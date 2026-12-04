/**
 * When the "your order has shipped" email is sent, and what it says (src/lib/orders/trackingEmail.ts).
 * Pure rules and the HTML: no database, no email service. The real saves are in tests/db/trackingEmail.db.spec.ts.
 */
import { describe, it, expect } from 'vitest'
import { isTrackingLink, planTrackingEmail } from '../../src/lib/orders/trackingEmail'
import { trackingEmailHtml } from '../../src/lib/orders/trackingEmailHtml'

const A = 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111'
const B = 'https://www.ups.com/track?tracknum=1Z999'
const order = (over: Record<string, unknown> = {}) => ({ status: 'paid', trackingLink: '', trackingEmailedLinks: '', ...over })
const plan = (data: Record<string, unknown>, original = order()) => planTrackingEmail(data, original)

describe('the full-address rule', () => {
  it('accepts https:// addresses only', () => {
    expect(isTrackingLink(A)).toBe(true)
    expect(isTrackingLink('  ' + B + '  ')).toBe(true)
    for (const bad of ['', '9400111899223', 'www.ups.com/track', 'http://ups.com/x', 'https://', 'https://localhost', 'https://a b.com', 'javascript:alert(1)', null, 5]) {
      expect(isTrackingLink(bad)).toBe(false)
    }
  })
})

describe('when it is sent', () => {
  it('sends when a link is added, and when it is changed', () => {
    expect(plan({ trackingLink: A }).send).toBe(A)
    expect(plan({ trackingLink: B }, order({ trackingLink: A, trackingEmailedLinks: A })).send).toBe(B)
  })

  it('does not send when the link is unchanged, not part of the save, or cleared', () => {
    expect(plan({ trackingLink: A }, order({ trackingLink: A })).send).toBeUndefined() // an older order saved again
    expect(plan({ status: 'completed' }, order({ trackingLink: A })).send).toBeUndefined()
    expect(plan({ trackingLink: '' }, order({ trackingLink: A })).send).toBeUndefined()
    expect(plan({ trackingLink: null }, order({ trackingLink: A })).send).toBeUndefined()
  })

  it('never sends the same link twice, even after changing away and back', () => {
    expect(plan({ trackingLink: A }, order({ trackingLink: B, trackingEmailedLinks: `${A}\n${B}` })).send).toBeUndefined()
  })

  it('does not send for a cancelled or refunded order, including one cancelled in the same save', () => {
    for (const status of ['cancelled', 'refunded']) {
      expect(plan({ trackingLink: A }, order({ status })).send).toBeUndefined()
      expect(plan({ trackingLink: A, status }).send).toBeUndefined()
    }
  })

  it('does not send when "Don\'t email the customer" is ticked', () => {
    expect(plan({ trackingLink: A, skipTrackingEmail: true }).send).toBeUndefined()
  })

  it('"Send tracking email again" re-sends the current link on purpose', () => {
    const sentBefore = order({ trackingLink: A, trackingEmailedLinks: A })
    expect(plan({ trackingLink: A, resendTrackingEmail: true }, sentBefore).send).toBe(A)
    expect(plan({ resendTrackingEmail: true }, sentBefore).send).toBe(A)
    expect(plan({ resendTrackingEmail: true }).error).toMatch(/Add a tracking link/)
    expect(plan({ resendTrackingEmail: true }, order({ trackingLink: A, status: 'refunded' })).error).toMatch(/cancelled or refunded/)
  })

  it('refuses a new link that is not a full https:// address, but lets an old bad one stay as it is', () => {
    expect(plan({ trackingLink: 'www.ups.com/x' }).error).toMatch(/beginning with https/)
    expect(plan({ trackingLink: 'www.ups.com/x', status: 'shipped' }, order({ trackingLink: 'www.ups.com/x' })).error).toBeUndefined()
  })
})

describe('the email', () => {
  const full = {
    id: 5,
    orderNumber: '1042',
    customerFirstName: 'Ada <b>',
    carrier: 'stamps_com',
    trackingNumber: '9400111',
    items: [{ productSnapshot: { name: 'BPC-157 & Co' }, variant: '5mg', quantity: 2 }],
  }

  it('has the order number, a Track Package button, the items and the carrier number, all escaped', () => {
    const html = trackingEmailHtml(full, A)
    expect(html).toContain('Your order #1042 has shipped')
    expect(html).toMatch(/<a href="https:\/\/tools\.usps\.com[^"]*"[^>]*>Track Package<\/a>/)
    expect(html).toContain('BPC-157 &amp; Co - 5mg &times; 2')
    expect(html).toContain('<strong>STAMPS</strong>')
    expect(html).toContain('Tracking number <strong>9400111</strong>')
    expect(html).toContain('Hi Ada &lt;b&gt;, your')
    expect(html).not.toContain('<b>')
  })

  it('leaves out a carrier number that does not belong to the link being sent (a link typed by hand)', () => {
    expect(trackingEmailHtml(full, B)).not.toContain('Tracking number <strong>')
  })
})
