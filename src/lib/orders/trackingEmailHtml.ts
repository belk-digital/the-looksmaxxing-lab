/** The HTML of the "your order has shipped" email. See trackingEmail.ts for when it is sent. */
import { esc, renderLayout } from '../subscriptions/emails'

const clean = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export function trackingEmailHtml(order: any, link: string): string {
  const number = order.orderNumber || order.id
  const name = clean(order.customerFirstName)
  // Carrier and number come from ShipStation; shown only when they belong to the link being sent.
  const tracking = clean(order.trackingNumber)
  const matches = tracking && (link.includes(tracking) || link.includes(encodeURIComponent(tracking)))
  const carrier = clean(order.carrier).replace(/_(com|walleted)$/i, '').replace(/_/g, ' ').toUpperCase()
  const rows = (order.items || [])
    .map((item: any) => {
      const product = item.productSnapshot?.name || 'Product'
      const variant = item.variant && item.variant !== 'DEFAULT' ? ` - ${item.variant}` : ''
      return `<li style="margin:0 0 6px 0;">${esc(product)}${esc(variant)} &times; ${esc(item.quantity)}</li>`
    })
    .join('')

  return renderLayout({
    badge: 'Shipped',
    title: `Your order #${number} has shipped`,
    intro: `${name ? `Hi ${esc(name)}, your` : 'Your'} order is on its way. Use the button below to track it.`,
    blocks: [
      matches
        ? `<p style="margin:0;font-size:14px;color:#111827;">${carrier ? `<strong>${esc(carrier)}</strong> &middot; ` : ''}Tracking number <strong>${esc(tracking)}</strong></p>`
        : '',
      rows ? `<ul style="margin:0;padding-left:18px;font-size:14px;color:#111827;">${rows}</ul>` : '',
      `<p style="margin:0;text-align:center;"><a href="${esc(link)}" style="display:inline-block;padding:14px 32px;background-color:#000;color:#fff;text-decoration:none;font-size:15px;font-weight:700;border-radius:8px;">Track Package</a></p>`,
      `<p style="margin:0;font-size:12px;color:#6b7280;word-break:break-all;">If the button does not work, copy this address into your browser:<br><a href="${esc(link)}" style="color:#111827;">${esc(link)}</a></p>`,
    ].filter(Boolean),
  })
}
