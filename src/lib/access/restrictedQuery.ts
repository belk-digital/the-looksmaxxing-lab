/**
 * Database side of the members-only restriction. SERVER ONLY.
 *
 * Asks for the products whose "Members only" box is ticked and excludes them by id. Doing it in the query (rather than
 * only filtering the results afterwards) keeps paging correct. Excluding by id also keeps products whose column is
 * empty (anything created outside the admin) visible, which a "membersOnly is not true" filter would not.
 */

import type { Payload, Where } from 'payload'
import { isRestrictionEnabled } from './restrictedProducts'

export async function getRestrictedProductIds(payload: Payload): Promise<Array<string | number>> {
  if (!isRestrictionEnabled()) return []

  const { docs } = await payload.find({
    collection: 'products',
    where: { membersOnly: { equals: true } },
    pagination: false,
    depth: 0,
    select: { membersOnly: true },
    overrideAccess: true,
  })

  return docs.map((doc: any) => doc.id)
}

/**
 * A `where` fragment that leaves restricted products out, ready to add to an `and` list.
 * Null when there is nothing to exclude (restriction switched off, or no restricted products exist).
 */
export async function publicProductsClause(payload: Payload): Promise<Where | null> {
  const ids = await getRestrictedProductIds(payload)
  return ids.length > 0 ? { id: { not_in: ids } } : null
}
