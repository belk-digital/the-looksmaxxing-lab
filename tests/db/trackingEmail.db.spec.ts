/**
 * The "your order has shipped" email through REAL order saves against a throwaway local PostgreSQL database.
 * Only the email sender is faked. Proves what unit tests cannot: the new columns exist and are written, nothing else on
 * the order is disturbed by recording the send, a failed email does not lose the save, and ShipStation saves send too.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import { createTestDatabase, bootPayload, seedStore, makeCustomer, shutdown } from './helpers'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

let db: Awaited<ReturnType<typeof createTestDatabase>>
let payload: any
let sent: { to?: string; subject: string; html: string }[]
let product: any
let customer: any

const A = 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111'
const B = 'https://www.ups.com/track?tracknum=1Z999'

beforeAll(async () => {
  db = await createTestDatabase()
  ;({ payload, sent } = await bootPayload(db.uri))
  product = (await seedStore(payload)).product
  customer = await makeCustomer(payload)
})
afterAll(async () => {
  await shutdown(payload, db)
})
beforeEach(() => {
  sent.length = 0
})

const makeOrder = (over: Record<string, unknown> = {}) =>
  payload.create({
    collection: 'orders',
    overrideAccess: true,
    depth: 0,
    data: {
      owner: customer.user.id,
      guestEmail: customer.email,
      customerFirstName: 'Cathy',
      status: 'paid',
      paymentStatus: 'captured',
      paymentMethod: 'zelle',
      fulfillmentStatus: 'unfulfilled',
      items: [{ product: product.id, quantity: 2, price: 20 }],
      notes: [{ type: 'internal', note: 'keep me' }],
      subtotal: 40,
      total: 60,
      shippingTotal: 20,
      taxTotal: 0,
      feeTotal: 0,
      ...over,
    } as any,
  }) as Promise<any>

const save = (id: any, data: Record<string, unknown>) => payload.update({ collection: 'orders', id, data, overrideAccess: true, depth: 0 }) as Promise<any>
const read = (id: any) => payload.findByID({ collection: 'orders', id, depth: 0, overrideAccess: true }) as Promise<any>

describe('saving a tracking link', () => {
  it('emails the customer once, records when, and leaves the rest of the order exactly as it was', async () => {
    const order = await makeOrder()
    const before = await read(order.id)
    expect(sent).toHaveLength(0)

    const saved = await save(order.id, { trackingLink: A })
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe(customer.email)
    expect(sent[0].subject).toBe(`Your order #${order.orderNumber} has shipped`)
    expect(sent[0].html).toContain('Track Package')
    expect(sent[0].html).toContain('9400111')
    expect(saved.trackingEmailedAt).toBeTruthy() // the admin sees it straight after saving

    const after = await read(order.id)
    expect(after.trackingEmailedAt).toBeTruthy()
    expect(after.trackingEmailedLinks).toBe(A)
    for (const key of ['items', 'notes', 'total', 'subtotal', 'status', 'guestEmail', 'orderNumber', 'paidAt']) {
      expect(after[key], key).toEqual(before[key])
    }
  })

  it('sends nothing when saved again, sends for a changed link, and never repeats an earlier one', async () => {
    const order = await makeOrder()
    await save(order.id, { trackingLink: A })
    sent.length = 0
    await save(order.id, { trackingLink: A, status: 'shipped' })
    expect(sent).toHaveLength(0)
    await save(order.id, { trackingLink: B })
    expect(sent).toHaveLength(1)
    await save(order.id, { trackingLink: A })
    expect(sent).toHaveLength(1)
    const after = await read(order.id)
    expect(after.trackingEmailedLinks).toBe(`${A}\n${B}`)
    expect(after.trackingEmailedAt).toBeFalsy() // the link now on the order was not emailed in this save
  })

  it('"Don\'t email the customer" saves quietly and unticks itself; "Send again" then sends', async () => {
    const order = await makeOrder()
    await save(order.id, { trackingLink: A, skipTrackingEmail: true })
    expect(sent).toHaveLength(0)
    let now = await read(order.id)
    expect(now.trackingLink).toBe(A)
    expect(now.skipTrackingEmail).toBeFalsy()
    expect(now.trackingEmailedAt).toBeFalsy()

    await save(order.id, { resendTrackingEmail: true })
    expect(sent).toHaveLength(1)
    now = await read(order.id)
    expect(now.resendTrackingEmail).toBeFalsy()
    expect(now.trackingEmailedAt).toBeTruthy()
  })

  it('rejects a link without https:// and changes nothing', async () => {
    const order = await makeOrder()
    await expect(save(order.id, { trackingLink: 'www.ups.com/track' })).rejects.toThrow(/https/)
    expect((await read(order.id)).trackingLink ?? '').toBe('')
    expect(sent).toHaveLength(0)
  })

  it('sends nothing for a cancelled order', async () => {
    const order = await makeOrder()
    await save(order.id, { status: 'cancelled' })
    sent.length = 0
    await save(order.id, { trackingLink: A })
    expect(sent.filter((m) => m.subject.includes('has shipped'))).toHaveLength(0)
  })

  it('works for a guest order (no account)', async () => {
    const order = await makeOrder({ owner: null, guestEmail: 'guest@example.com' })
    await save(order.id, { trackingLink: A })
    expect(sent.map((m) => m.to)).toEqual(['guest@example.com'])
  })

  it('a failed email still saves the order, leaves "emailed on" empty, and can be sent again', async () => {
    const order = await makeOrder()
    const working = payload.sendEmail
    payload.sendEmail = async () => {
      throw new Error('mail service down')
    }
    try {
      await save(order.id, { trackingLink: A })
    } finally {
      payload.sendEmail = working
    }
    let now = await read(order.id)
    expect(now.trackingLink).toBe(A)
    expect(now.trackingEmailedAt).toBeFalsy()
    await save(order.id, { resendTrackingEmail: true })
    now = await read(order.id)
    expect(sent).toHaveLength(1)
    expect(now.trackingEmailedAt).toBeTruthy()
  })

  it('a ShipStation shipment emails the customer once, even when reported twice', async () => {
    const { applyShipmentToOrder } = await import('@/lib/shipstation/sync')
    const order = await makeOrder()
    const shipment = { orderKey: `lgv-${order.id}`, trackingNumber: '9400111899223197428490', carrierCode: 'stamps_com', shipDate: '2026-12-05' }
    await applyShipmentToOrder(payload, await read(order.id), shipment)
    await applyShipmentToOrder(payload, await read(order.id), shipment)
    expect(sent).toHaveLength(1)
    expect(sent[0].html).toContain('Tracking number <strong>9400111899223197428490</strong>')
    expect((await read(order.id)).status).toBe('shipped')
  })

  it('a bulk save of several orders sends each customer their own link only', async () => {
    const first = await makeOrder({ guestEmail: 'one@example.com' })
    const second = await makeOrder({ guestEmail: 'two@example.com' })
    await payload.update({ collection: 'orders', where: { id: { in: [first.id, second.id] } }, data: { trackingLink: A }, overrideAccess: true })
    expect(sent.map((m) => m.to).sort()).toEqual(['one@example.com', 'two@example.com'])
  })
})
