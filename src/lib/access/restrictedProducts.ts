/**
 * Members-only products are only for logged-in customers.
 *
 * A product is members-only when its "Members only" checkbox is ticked in the admin (Products -> the product, or tick
 * several in the list and use Edit). Nothing about its name or address matters. This file has no Node or database
 * imports, so the middleware (which runs on the edge), server code and browser code can all use it.
 *
 * The middleware and the basket cannot read the database, so they ask /api/members-only (see membersOnlyLookup.ts).
 *
 * Kill switch: set NEXT_PUBLIC_RESTRICT_SPRAYS=false in Vercel (and redeploy) to show everything to everyone again.
 * (The name is from when only the sprays were restricted; it now switches off the whole restriction.)
 */

/** What members-only means in plain words, for the sentences shown to visitors. Keep in step with the list above. */
export const MEMBERS_ONLY_SUMMARY = 'nasal sprays and GLP-1 compounds'

/** Why a visitor was sent to the login page. The login page uses it to explain what is going on. */
export const LOGIN_REASON_CATALOGUE = 'catalogue'

export const RESTRICTED_LOGIN_MESSAGE = `Our ${MEMBERS_ONLY_SUMMARY} are available to logged-in customers. Please log in or create a free account to continue.`

export function isRestrictionEnabled(): boolean {
  return process.env.NEXT_PUBLIC_RESTRICT_SPRAYS !== 'false'
}

/** Is this product (a database record) members-only? False when the restriction is switched off. */
export function isMembersOnly(product: unknown): boolean {
  return isRestrictionEnabled() && (product as { membersOnly?: unknown } | null | undefined)?.membersOnly === true
}

/** Leaves members-only products out of a list of product records. */
export function withoutRestricted<T>(products: readonly T[]): T[] {
  return products.filter((product) => !isMembersOnly(product))
}

/** "/products/bpc-157-spray" -> "bpc-157-spray"; null for any other path. */
export function productSlugFromPath(pathname: string): string | null {
  const match = /^\/products\/([^/]+)\/?$/.exec(pathname)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

export type GateDecision = { action: 'allow' } | { action: 'redirect'; to: string }

/**
 * Decides what to do with a request for `pathname`: a logged-out visitor asking for a members-only product page is
 * sent to the login page (and brought back afterwards); everything else goes through untouched. `membersOnly` is the
 * answer for the product at that address.
 * Only the path is carried in `next` (it must stay short and on this site for the login page to accept it).
 */
export function gateRestrictedPath(args: { pathname: string; hasToken: boolean; membersOnly: boolean }): GateDecision {
  if (args.hasToken || !args.membersOnly || !isRestrictionEnabled()) return { action: 'allow' }
  if (!productSlugFromPath(args.pathname)) return { action: 'allow' }
  return {
    action: 'redirect',
    to: `/login?next=${encodeURIComponent(args.pathname)}&reason=${LOGIN_REASON_CATALOGUE}`,
  }
}
