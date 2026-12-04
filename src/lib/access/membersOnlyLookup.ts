/**
 * How the middleware (and the browser's basket notice) finds out whether a product is members-only.
 *
 * The answer lives in the database (the "Members only" checkbox), which the middleware cannot read itself, so it asks
 * the site's own small endpoint, /api/members-only. This file has no Node or database imports.
 */

/** How long the middleware reuses an answer. A change made in the admin takes at most this long to lock a page. */
export const LOOKUP_CACHE_MS = 30_000
const LOOKUP_TIMEOUT_MS = 3_000
const CACHE_LIMIT = 500

/**
 * ONLY used if the endpoint cannot be reached and this server has never had an answer for that product: the products
 * that were members-only before the checkbox existed stay closed, everything else stays open. The checkbox is the
 * rule at all other times.
 */
const FALLBACK_SLUG_FRAGMENTS = ['spray', 'tirzepatide', 'semaglutide']

export function membersOnlyUrl(slugs: readonly string[], origin = ''): string {
  return `${origin}/api/members-only?slugs=${encodeURIComponent(slugs.join(','))}`
}

/** Which of these products are members-only. Throws if the endpoint cannot answer. */
export async function fetchMembersOnlySlugs(slugs: readonly string[], origin = ''): Promise<string[]> {
  const response = await fetch(membersOnlyUrl(slugs, origin), {
    cache: 'no-store',
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`members-only lookup answered ${response.status}`)
  const body = await response.json()
  if (!Array.isArray(body?.membersOnly)) throw new Error('members-only lookup gave an unreadable answer')
  return body.membersOnly
}

const cache = new Map<string, { value: boolean; at: number }>()

/** For the middleware: is the product at this address members-only? Never throws. */
export async function isMembersOnlyAddress(slug: string, origin: string): Promise<boolean> {
  const known = cache.get(slug)
  if (known && Date.now() - known.at < LOOKUP_CACHE_MS) return known.value
  try {
    const value = (await fetchMembersOnlySlugs([slug], origin)).includes(slug)
    if (cache.size >= CACHE_LIMIT) cache.clear()
    cache.set(slug, { value, at: Date.now() })
    return value
  } catch (error) {
    console.error('[members-only] lookup failed for', slug, error)
    if (known) return known.value
    return FALLBACK_SLUG_FRAGMENTS.some((fragment) => slug.toLowerCase().includes(fragment))
  }
}

/** Test helper: forget every remembered answer. */
export function clearMembersOnlyCache(): void {
  cache.clear()
}
