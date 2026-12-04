import { CollectionConfig } from 'payload'
import { validateStatusTransition } from '../lib/orders/state'
import { sql } from '@payloadcms/db-postgres'
import { afterOrderChange } from '@/hooks/orders'
import { trackingEmailAfterChange, trackingEmailBeforeChange } from '../lib/orders/trackingEmail'

export const Orders: CollectionConfig = {
  slug: 'orders',
  admin: {
    useAsTitle: 'orderNumber',
    defaultColumns: ['orderNumber', 'orderType', 'status', 'paymentStatus', 'fulfillmentStatus', 'owner', 'orderTime'],
    description: 'Customer orders – generated server‑side only.',
  },
  access: {
    read: ({ req }) => {
      if (req.user?.role === 'admin') return true
      if (!req.user) return false
      return { owner: { equals: req.user.id } }
    },
    create: () => false,
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      async ({ operation, originalDoc, data, req }) => {
        if (operation === 'create') {
          const db = req.payload.db as any
          const counterRes: any = await db.drizzle.execute(sql`INSERT INTO "order_counters" ("id", "counter", "created_at", "updated_at") VALUES (1, 1000, now(), now())
                      ON CONFLICT ("id") DO UPDATE SET "counter" = "order_counters"."counter" + 1, "updated_at" = now()
                      RETURNING "counter"`)
          const counter = (counterRes.rows ? counterRes.rows[0].counter : counterRes[0].counter)
          data.orderNumber = `${counter}`

          if (Array.isArray(data.items)) {
            const snapshotItems = await Promise.all(
              data.items.map(async (item: any) => {
                const product = await req.payload.find({
                  collection: 'products',
                  where: { id: { equals: item.product } },
                  depth: 0,
                })
                return { ...item, productSnapshot: product?.docs?.[0] ?? null }
              }),
            )
            data.items = snapshotItems
          }

          if (data.shippingAddress) data.shippingAddress = { ...data.shippingAddress }
          if (data.billingAddress) data.billingAddress = { ...data.billingAddress }
        }

        if (operation === 'update' && originalDoc) {
          const oldStatus = originalDoc.status as any
          const newStatus = data.status as any
          if (oldStatus && newStatus && oldStatus !== newStatus) {
            validateStatusTransition(oldStatus, newStatus)
          }

          // A refunded/cancelled order that is reinstated goes back into the ShipStation queue. Its old ShipStation order
          // was cancelled (or never sent) and cannot be revived, so it is re-sent by the cron / next push as a fresh one.
          // Marked here, in the same write, rather than from afterChange (a second write to this row would deadlock).
          const becomingLive =
            ['refunded', 'cancelled'].includes(oldStatus) && newStatus && !['refunded', 'cancelled'].includes(newStatus)
          if (becomingLive && ['cancelled', 'skipped'].includes(originalDoc.shipstationSyncStatus)) {
            data.shipstationSyncStatus = 'pending'
            data.shipstationSyncAttempts = 0
            data.shipstationSyncError = null
          }
        }

        // Remember when an order was actually paid (used by subscriptions to schedule the next order)
        if (data.paymentStatus === 'captured' && !data.paidAt && originalDoc?.paymentStatus !== 'captured') {
          data.paidAt = new Date().toISOString()
        }

        // "Send to ShipStation again" (one-shot tickbox): reset the hand-off to "waiting" and let afterChange send it right
        // away. The sync status itself is system-owned (see the field access in collections/Orders.ts), so this is the only
        // way for the admin to ask for a retry. Cleared here so it never repeats.
        if (data.shipstationRetry) {
          data.shipstationSyncStatus = 'pending'
          data.shipstationSyncAttempts = 0
          data.shipstationSyncError = null
          data.shipstationRetry = null
          req.context.retryShipStation = true
        }

        // Handle notes processing
        if (data.notes && Array.isArray(data.notes)) {
          const queuedCustomerNotes: string[] = []
          
          data.notes = data.notes.map((note: any) => {
            // Auto-stamp the date for new notes
            if (!note.date) {
              note.date = new Date().toISOString()
            }
            
            // Queue customer notes to be emailed if they haven't been sent yet
            if (note.type === 'customer' && !note.isEmailed) {
              queuedCustomerNotes.push(note.note)
              note.isEmailed = true // Mark as emailed so it doesn't get sent again
            }
            
            return note
          })

          if (queuedCustomerNotes.length > 0) {
            req.context.queuedCustomerNotes = queuedCustomerNotes
          }
        }
      },
      trackingEmailBeforeChange,
    ],
    afterChange: [
      afterOrderChange,
      trackingEmailAfterChange,
      async ({ operation, doc }) => {
        if (operation === 'update') {
          // TODO: send status change email (Phase 14)
        }
      },
    ],
  },
  fields: [
    {
      name: 'orderNumber',
      type: 'text',
      admin: { readOnly: true, description: 'Auto‑generated order identifier (e.g. 1000, 1001).' },
    },
    {
      name: 'orderType',
      type: 'select',
      required: true,
      defaultValue: 'one_time',
      index: true,
      options: [
        { label: 'One-time order', value: 'one_time' },
        { label: 'Subscription - first order', value: 'subscription_first' },
        { label: 'Subscription - repeat order', value: 'subscription_cycle' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'One-time order, or one order of a subscription. Set automatically.',
      },
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: false,
      admin: { description: 'User who placed the order (null for guests).' },
    },
    {
      name: 'customerFirstName',
      type: 'text',
      admin: { description: 'First name of the customer (useful for guest orders).' },
    },
    {
      name: 'customerLastName',
      type: 'text',
    },
    {
      name: 'customerPhone',
      type: 'text',
    },
    {
      name: 'items',
      type: 'array',
      fields: [
        { 
          name: 'product', 
          type: 'relationship', 
          relationTo: 'products', 
          required: false,
        },
        { name: 'variant', type: 'text', admin: { description: 'The variant or bundle purchased' } },
        { name: 'price', type: 'number', admin: { description: 'Price paid per unit at the time of order' } },
        { name: 'quantity', type: 'number', required: true },
        {
          type: 'collapsible',
          label: 'Product Snapshot Data',
          admin: {
            initCollapsed: true,
          },
          fields: [
            {
              name: 'productSnapshot',
              type: 'json',
              admin: { description: 'Snapshot of product data at order time. Collapsed to save space.' },
            },
          ]
        },
      ],
    },
    {
      name: 'shippingAddress',
      type: 'group',
      fields: [
        { name: 'line1', type: 'text' },
        { name: 'line2', type: 'text' },
        { name: 'city', type: 'text' },
        { name: 'state', type: 'text' },
        { name: 'postalCode', type: 'text' },
        { name: 'country', type: 'text' },
      ],
    },
    {
      name: 'billingAddress',
      type: 'group',
      fields: [
        { name: 'line1', type: 'text' },
        { name: 'line2', type: 'text' },
        { name: 'city', type: 'text' },
        { name: 'state', type: 'text' },
        { name: 'postalCode', type: 'text' },
        { name: 'country', type: 'text' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Paid', value: 'paid' },
        { label: 'Fulfilled', value: 'fulfilled' },
        { label: 'Shipped', value: 'shipped' },
        { label: 'Completed', value: 'completed' },
        { label: 'Refunded', value: 'refunded' },
        { label: 'Cancelled', value: 'cancelled' },
      ],
      required: true,
      defaultValue: 'pending',
    },
    // ---- ShipStation (see src/lib/shipstation) -------------------------------------------------
    // SYSTEM-OWNED fields: written only by the integration (local API, which bypasses field access). They have
    // `access.update: false` so the admin panel can never write them. That matters: when you press Save, the admin
    // form sends back EVERY field on the page, read-only ones included, with the values it loaded. A page opened (or
    // saved) before the background hand-off finished would otherwise overwrite "Sent to ShipStation" with the old
    // "Waiting to send" on its next Save. Field-level update access makes Payload strip them from admin saves.
    { name: 'carrier', type: 'text', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true, description: 'Carrier that shipped the order (set automatically from ShipStation).' } },
    { name: 'trackingNumber', type: 'text', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true, description: 'Set automatically from ShipStation. For an order shipped by hand, use "Tracking link".' } },
    { name: 'shippedAt', type: 'date', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'shipstationSyncStatus',
      type: 'select',
      access: { update: () => false },
      // No defaultValue on purpose: orders from before the integration stay empty and are never pushed.
      // New orders are stamped 'pending' by checkout (createPayloadOrder).
      options: [
        { label: 'Waiting to send', value: 'pending' },
        { label: 'Sent to ShipStation', value: 'synced' },
        { label: 'Failed (will retry)', value: 'failed' },
        { label: 'Ship manually (international / address problem)', value: 'manual' },
        { label: 'Not sent (already shipped or voided)', value: 'skipped' },
        { label: 'Cancelled in ShipStation', value: 'cancelled' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Where this order is in the ShipStation hand-off. To retry a failed or manual order after fixing it, tick "Send to ShipStation again" below and save.',
      },
    },
    {
      name: 'shipstationRetry',
      type: 'checkbox',
      label: 'Send to ShipStation again',
      admin: {
        position: 'sidebar',
        description: 'Tick and save to send this order to ShipStation again right away (e.g. after fixing the address of a "Ship manually" order). Clears itself. Safe on an order that is already in ShipStation: no duplicate is made.',
      },
    },
    { name: 'shipstationOrderId', type: 'text', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true, description: 'ShipStation order id.' } },
    { name: 'shipstationSyncError', type: 'text', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true, description: 'Why the last hand-off attempt failed, or why it needs manual shipping.' } },
    { name: 'shipstationSyncAttempts', type: 'number', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true } },
    { name: 'shipstationSyncedAt', type: 'date', access: { update: () => false }, admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'paymentMethod',
      type: 'select',
      options: [
        { label: 'Stripe (Credit Card)', value: 'stripe' },
        { label: 'Credit / Debit Card (Manual Link)', value: 'stripe_link' },
        { label: 'Apple Pay (Manual)', value: 'apple_pay' },
        { label: 'Zelle (Manual)', value: 'zelle' },
        { label: 'Credit Card (via Longevia Beauty)', value: 'authnet_bridge' },
      ],
      required: true,
      defaultValue: 'stripe',
    },
    {
      name: 'paymentStatus',
      type: 'select',
      options: [
        { label: 'Unpaid', value: 'unpaid' },
        { label: 'Authorized', value: 'authorized' },
        { label: 'Captured', value: 'captured' },
        { label: 'Refunded', value: 'refunded' },
      ],
      required: true,
      defaultValue: 'unpaid',
    },
    {
      name: 'fulfillmentStatus',
      type: 'select',
      options: [
        { label: 'Unfulfilled', value: 'unfulfilled' },
        { label: 'Partial', value: 'partial' },
        { label: 'Fulfilled', value: 'fulfilled' },
      ],
      required: true,
      defaultValue: 'unfulfilled',
    },
    {
      name: 'trackingLink',
      type: 'text',
      admin: {
        position: 'sidebar',
        description: 'The full tracking address, starting with https://. Saving a new link emails it to the customer.',
      },
    },
    {
      name: 'skipTrackingEmail',
      type: 'checkbox',
      label: "Don't email the customer",
      admin: { position: 'sidebar', description: 'Tick before saving to change the tracking link quietly. Clears itself.' },
    },
    {
      name: 'resendTrackingEmail',
      type: 'checkbox',
      label: 'Send tracking email again',
      admin: { position: 'sidebar', description: 'Tick and save to email the current tracking link again. Clears itself.' },
    },
    {
      name: 'trackingEmailedAt',
      type: 'date',
      label: 'Tracking emailed on',
      access: { update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime' },
        description: 'When the current tracking link was emailed. Empty means it has not been.',
      },
    },
    // Every link already emailed for this order, one per line, so the same one is never sent twice by accident.
    { name: 'trackingEmailedLinks', type: 'textarea', access: { update: () => false }, admin: { hidden: true } },
    {
      name: 'refunds',
      type: 'array',
      fields: [
        { name: 'amount', type: 'number' },
        { name: 'reason', type: 'text' },
        { name: 'createdAt', type: 'date', admin: { readOnly: true } },
      ],
    },
    { name: 'subtotal', type: 'number', admin: { position: 'sidebar', description: 'Before discounts/shipping/tax' } },
    { name: 'discountTotal', type: 'number', admin: { position: 'sidebar', description: 'Everything taken off the subtotal: the member discount plus any coupon' } },
    {
      name: 'memberDiscountTotal',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', readOnly: true, description: 'The part of the discount that was the member discount (logged-in customers)' },
    },
    {
      name: 'memberDiscountPercent',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true, description: 'The member discount percent that was applied (empty if none)' },
    },
    { name: 'redeemedPoints', type: 'number', defaultValue: 0, admin: { position: 'sidebar', description: 'Maxx Points used in this order ($1 per point)' } },
    { name: 'shippingTotal', type: 'number', admin: { position: 'sidebar' }, defaultValue: 0 },
    {
      name: 'taxTotal',
      type: 'number',
      required: true,
      defaultValue: 0,
    },
    {
      name: 'feeTotal',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: { description: 'Total of all applied processing fees in cents' },
    },
    {
      name: 'total',
      type: 'number',
      required: true,
      defaultValue: 0,
    },
    {
      name: 'appliedFees',
      type: 'array',
      admin: { description: 'Processing fees applied to this order' },
      fields: [
        { name: 'feeId', type: 'relationship', relationTo: 'processing-fees' },
        { name: 'feeName', type: 'text' },
        { name: 'amount', type: 'number' },
      ],
    },
    { name: 'shippingMethod', type: 'text', admin: { position: 'sidebar' } },
    { name: 'couponCode', type: 'text', admin: { position: 'sidebar' } },
    { name: 'customerNote', type: 'textarea' },
    { name: 'guestEmail', type: 'text', admin: { position: 'sidebar', description: 'For orders without a registered user account' } },
    {
      name: 'isFinalized',
      type: 'checkbox',
      defaultValue: false,
      // System-owned (finalizeOrder sets it with a raw SQL claim). The admin form re-submits every field it loaded, so
      // without this a page loaded before finalization would write the stale "false" back.
      access: { update: () => false },
      admin: { position: 'sidebar', readOnly: true, description: 'Set automatically after order finalization to prevent double-processing.' },
    },
    { name: 'createdAt', type: 'date', admin: { position: 'sidebar', disabled: true } },
    { name: 'updatedAt', type: 'date', admin: { position: 'sidebar', disabled: true } },
    {
      name: 'orderTime',
      type: 'ui',
      admin: {
        components: {
          Field: '@/components/admin/NullField',
          Cell: '@/components/admin/TimeAgoCell',
        },
      },
    },
    {
      type: 'collapsible',
      label: 'Subscription details',
      admin: { initCollapsed: true, description: 'Filled in automatically for subscription orders.' },
      fields: [
        { name: 'subscription', type: 'relationship', relationTo: 'subscriptions', admin: { readOnly: true } },
        { name: 'cycleNumber', type: 'number', admin: { readOnly: true, description: 'Which order of the subscription this is (1 = first).' } },
        { name: 'cyclesTotal', type: 'number', admin: { readOnly: true, description: 'Not used any more (a subscription has no fixed length). Older orders may show a number.' } },
        { name: 'subscriptionDiscountPercent', type: 'number', admin: { readOnly: true } },
        { name: 'invoiceDueDate', type: 'date', admin: { readOnly: true, description: 'Payment due date of this invoice.' } },
        { name: 'invoiceReminderStage', type: 'number', defaultValue: 0, admin: { readOnly: true, description: '0 none, 1 due-day reminder sent, 2 final notice sent.' } },
        { name: 'invoiceToken', type: 'text', admin: { readOnly: true, description: 'Secret that lets the customer open the pay link for this invoice.' } },
      ],
    },
    { name: 'paidAt', type: 'date', admin: { position: 'sidebar', readOnly: true, description: 'When payment was confirmed.' } },
    { name: 'paymentTxnId', type: 'text', admin: { position: 'sidebar', readOnly: true, description: 'Card transaction id from the payment gateway.' } },
    {
      name: 'notes',
      type: 'array',
      label: 'Order Notes',
      admin: {
        description: 'Keep a running history of internal notes or send messages directly to the customer.',
      },
      fields: [
        {
          name: 'type',
          type: 'radio',
          required: true,
          defaultValue: 'internal',
          options: [
            { label: 'Internal Note (Private)', value: 'internal' },
            { label: 'Message to Customer (Emailed)', value: 'customer' },
          ],
          admin: {
            layout: 'horizontal',
          },
          access: {
            update: ({ siblingData }) => !siblingData?.isEmailed,
          },
        },
        {
          name: 'note',
          type: 'textarea',
          required: true,
          access: {
            update: ({ siblingData }) => !siblingData?.isEmailed,
          },
        },
        {
          name: 'date',
          type: 'date',
          admin: {
            readOnly: true,
            description: 'Auto-stamped when you save.',
          },
        },
        {
          name: 'isEmailed',
          type: 'checkbox',
          label: 'Dispatched to Customer',
          admin: {
            readOnly: true,
            condition: (data, siblingData) => siblingData?.isEmailed,
          },
        },
      ],
    },
  ],
}
