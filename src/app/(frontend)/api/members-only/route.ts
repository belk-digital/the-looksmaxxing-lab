import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { isRestrictionEnabled } from '@/lib/access/restrictedProducts'

// GET /api/members-only?slugs=a,b  ->  { membersOnly: ["a"] }
// Says which of the products asked about have the "Members only" checkbox ticked. It answers only about addresses the
// caller already knows (it never lists the members-only catalogue). Used by the middleware and the basket notice.

export const dynamic = 'force-dynamic'

const MAX_SLUGS = 50
const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  const slugs = (new URL(request.url).searchParams.get('slugs') ?? '')
    .split(',')
    .map((slug) => slug.trim())
    .filter(Boolean)
    .slice(0, MAX_SLUGS)

  if (slugs.length === 0 || !isRestrictionEnabled()) {
    return NextResponse.json({ membersOnly: [] }, { headers: NO_STORE })
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'products',
      where: { and: [{ slug: { in: slugs } }, { membersOnly: { equals: true } }] },
      pagination: false,
      depth: 0,
      select: { slug: true },
      overrideAccess: true,
    })
    return NextResponse.json({ membersOnly: docs.map((doc: any) => doc.slug) }, { headers: NO_STORE })
  } catch (error) {
    console.error('[api/members-only] lookup failed', error)
    // An error, not an empty list: "nothing is members-only" would open every locked page.
    return NextResponse.json({ error: 'lookup failed' }, { status: 500, headers: NO_STORE })
  }
}
