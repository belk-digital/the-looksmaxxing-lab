/**
 * The members-only rule: a product with the "Members only" box ticked is for logged-in customers only.
 *
 * What is tested:
 * - Only the checkbox decides: not the name, not the address.
 * - The login redirect for members-only pages: who is sent where, and that the way back is a safe path.
 * - The kill switch (NEXT_PUBLIC_RESTRICT_SPRAYS=false) turns everything off.
 * - The list helper used by every listing.
 *
 * Pure functions: no database, no network. (The lookup the middleware makes is in membersOnlyLookup.int.spec.ts.)
 */

import { describe, it, expect, afterEach } from 'vitest'
import {
  gateRestrictedPath,
  isMembersOnly,
  isRestrictionEnabled,
  productSlugFromPath,
  withoutRestricted,
} from '../../src/lib/access/restrictedProducts'
import { safeNextPath } from '../../src/lib/auth/safeRedirect'
import { MEMBERS_ONLY_SLUGS } from './fixtures/liveProductSlugs'

const savedFlag = process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
afterEach(() => {
  if (savedFlag === undefined) delete process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
  else process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = savedFlag
})

const gate = (pathname: string, membersOnly: boolean, hasToken = false) => gateRestrictedPath({ pathname, hasToken, membersOnly })

describe('the checkbox decides which products are members-only', () => {
  it('is members-only only when the box is ticked', () => {
    expect(isMembersOnly({ slug: 'bpc-157', membersOnly: true })).toBe(true)
    expect(isMembersOnly({ slug: 'bpc-157', membersOnly: false })).toBe(false)
    // never ticked, or a product created outside the admin
    expect(isMembersOnly({ slug: 'bpc-157' })).toBe(false)
    expect(isMembersOnly({ slug: 'bpc-157', membersOnly: null })).toBe(false)
  })

  it('does not look at the name or address any more', () => {
    for (const slug of ['bpc-157-spray', 'tirzepatide', 'semaglutide', 'glp-3rta-spray']) {
      expect(isMembersOnly({ slug, membersOnly: false })).toBe(false)
    }
  })

  it('treats anything that is not a ticked product record as public', () => {
    for (const value of [undefined, null, 42, 'bpc-157-spray', {}, { membersOnly: 'true' }, { membersOnly: 1 }]) {
      expect(isMembersOnly(value)).toBe(false)
    }
  })

  it('withoutRestricted removes ticked products and keeps everything else, in order', () => {
    const items = [
      { slug: 'a', membersOnly: false },
      { slug: 'b', membersOnly: true },
      { slug: 'c' },
      { slug: 'd', membersOnly: true },
      { slug: 'e-spray', membersOnly: false },
    ]
    expect(withoutRestricted(items).map((i) => i.slug)).toEqual(['a', 'c', 'e-spray'])
  })
})

describe('the kill switch', () => {
  it('is on unless it is explicitly set to "false"', () => {
    delete process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
    expect(isRestrictionEnabled()).toBe(true)
    process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = 'true'
    expect(isRestrictionEnabled()).toBe(true)
    process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = 'false'
    expect(isRestrictionEnabled()).toBe(false)
  })

  it('shows everything to everyone again when switched off, even ticked products', () => {
    process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = 'false'
    expect(isMembersOnly({ membersOnly: true })).toBe(false)
    expect(withoutRestricted([{ membersOnly: true }, { membersOnly: true }])).toHaveLength(2)
    expect(gate('/products/x', true)).toEqual({ action: 'allow' })
  })
})

describe('reading a product address from a path', () => {
  it('finds the product address in /products/<slug>', () => {
    expect(productSlugFromPath('/products/bpc-157-spray')).toBe('bpc-157-spray')
    expect(productSlugFromPath('/products/bpc-157-spray/')).toBe('bpc-157-spray')
    expect(productSlugFromPath('/products/BPC%2D157%2Dspray')).toBe('BPC-157-spray')
  })

  it('returns null for every other kind of page', () => {
    for (const path of ['/products', '/products/', '/shop', '/', '/journal/some-spray-post', '/products/a/b', '/account/products/x-spray']) {
      expect(productSlugFromPath(path)).toBeNull()
    }
  })

  it('does not throw on a broken % sequence', () => {
    expect(productSlugFromPath('/products/%E0%A4%A-spray')).toBe('%E0%A4%A-spray')
  })
})

describe('sending logged-out visitors to the login page', () => {
  it('redirects a logged-out visitor asking for a members-only page, with a way back', () => {
    expect(gate('/products/bpc-157-spray', true)).toEqual({
      action: 'redirect',
      to: '/login?next=%2Fproducts%2Fbpc-157-spray&reason=catalogue',
    })
  })

  it('lets a logged-in visitor through, and anyone to a public product', () => {
    expect(gate('/products/bpc-157-spray', true, true)).toEqual({ action: 'allow' })
    expect(gate('/products/bpc-157', false)).toEqual({ action: 'allow' })
  })

  it('never touches pages that are not a product page', () => {
    for (const path of ['/', '/shop', '/products', '/journal', '/about', '/cart', '/checkout']) {
      expect(gate(path, true)).toEqual({ action: 'allow' })
    }
  })

  it('produces a way back that the login page will accept (a short path on this site), and says why', () => {
    for (const slug of MEMBERS_ONLY_SLUGS) {
      const decision = gate(`/products/${slug}`, true)
      if (decision.action !== 'redirect') throw new Error('expected a redirect')
      const url = new URL(decision.to, 'https://example.com')
      expect(safeNextPath(url.searchParams.get('next'))).toBe(`/products/${slug}`)
      expect(url.searchParams.get('reason')).toBe('catalogue')
    }
  })
})
