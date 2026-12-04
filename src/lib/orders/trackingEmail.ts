/**
 * The "your order has shipped" email.
 *
 * It is sent when an order's Tracking link is saved and ALL of these are true:
 *  - the link is new or different in this save,
 *  - it is a full https:// address,
 *  - the order is not cancelled or refunded,
 *  - that exact link has not been emailed for this order before,
 *  - "Don't email the customer" is not ticked.
 * "Send tracking email again" re-sends the current link on purpose.
 *
 * It covers links pasted by staff AND links filled in by ShipStation (both save the order the same way).
 * A failed email never blocks the save: it is logged and "Tracking emailed on" stays empty, so staff can send again.
 */
import { APIError, type CollectionAfterChangeHook, type CollectionBeforeChangeHook } from 'payload'

const CLOSED = ['cancelled', 'refunded']
const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const sentLinks = (value: unknown) => clean(value).split('\n').filter(Boolean)
const contextKey = (orderId: unknown) => `trackingEmail:${orderId}`

/** A full web address starting with https:// (a bare number or "www.ups.com/..." would be a broken button). */
export function isTrackingLink(value: unknown): boolean {
  const link = clean(value)
  if (!/^https:\/\/\S+$/i.test(link)) return false
  try {
    return new URL(link).hostname.includes('.')
  } catch {
    return false
  }
}

/** Decides, before an order is saved, whether to email its tracking link. Pure. */
export function planTrackingEmail(data: any, original: any): { send?: string; error?: string; changed: boolean } {
  const before = clean(original?.trackingLink)
  const link = data?.trackingLink === undefined ? before : clean(data.trackingLink)
  const changed = link !== before
  const closed = CLOSED.includes(data?.status ?? original?.status)
  const resend = data?.resendTrackingEmail === true

  // Only a link being changed (or sent on purpose) is checked, so older orders can still be saved as they are.
  if ((changed || resend) && link && !isTrackingLink(link)) {
    return { changed, error: 'The tracking link must be the full web address of the tracking page, beginning with https' }
  }
  if (resend) {
    if (!link) return { changed, error: 'Add a tracking link before sending the tracking email.' }
    if (closed) return { changed, error: 'This order is cancelled or refunded, so no tracking email can be sent.' }
    return { changed, send: link }
  }
  if (!changed || !link || closed || data?.skipTrackingEmail === true) return { changed }
  if (sentLinks(original?.trackingEmailedLinks).includes(link)) return { changed }
  return { changed, send: link }
}

export const trackingEmailBeforeChange: CollectionBeforeChangeHook = async ({ operation, data, originalDoc, req }) => {
  if (operation !== 'update' || !originalDoc) return data
  const plan = planTrackingEmail(data, originalDoc)
  if (plan.error) throw new APIError(plan.error, 400, null, true)

  if (typeof data.trackingLink === 'string') data.trackingLink = data.trackingLink.trim()
  // A new link has not been emailed yet.
  if (plan.changed) data.trackingEmailedAt = null
  // The two tickboxes are for one save only.
  data.skipTrackingEmail = false
  data.resendTrackingEmail = false
  // Keyed by order: a bulk edit saves several orders in one request.
  req.context[contextKey(originalDoc.id)] = plan.send
  return data
}

export const trackingEmailAfterChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const link = req.context[contextKey(doc.id)] as string | undefined
  if (!link) return doc
  delete req.context[contextKey(doc.id)]

  try {
    let to = clean(doc.guestEmail)
    if (!to && doc.owner) {
      const owner: any =
        typeof doc.owner === 'object' ? doc.owner : await req.payload.findByID({ collection: 'users', id: doc.owner, depth: 0, overrideAccess: true, req })
      to = clean(owner?.email)
    }
    if (!to) {
      req.payload.logger.error(`Tracking email not sent: order ${doc.id} has no customer email`)
      return doc
    }

    // Loaded only when needed: this file is part of the Orders collection, which scripts load outside Next, and the
    // email layout pulls in modules (login) that only work inside the app.
    const { trackingEmailHtml } = await import('./trackingEmailHtml')
    await req.payload.sendEmail({ to, subject: `Your order #${doc.orderNumber || doc.id} has shipped`, html: trackingEmailHtml(doc, link) })

    const record = {
      trackingEmailedAt: new Date().toISOString(),
      trackingEmailedLinks: [...new Set([...sentLinks(doc.trackingEmailedLinks), link])].join('\n'),
    }
    // Written straight to the database, in the same transaction: saving the order again from inside its own save
    // would run every order hook a second time.
    await req.payload.db.updateOne({ collection: 'orders', id: doc.id, data: record, req, returning: false })
    req.payload.logger.info(`Tracking email sent for order ${doc.id}`)
    return { ...doc, ...record }
  } catch (err) {
    req.payload.logger.error({ err }, `Tracking email failed for order ${doc.id}`)
    return doc
  }
}
