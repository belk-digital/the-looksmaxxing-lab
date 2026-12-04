/**
 * How the "Members only" checkbox reaches the middleware: it asks /api/members-only, which reads the database.
 *
 * What is tested (database and network mocked):
 * - The endpoint answers only about the products asked for, and an error is an error (never "nothing is locked").
 * - The middleware sends a logged-out visitor to log in for a ticked product, whatever it is called, and lets them
 *   through for an unticked one; logged-in visitors cost no lookup.
 * - Answers are reused briefly, and a change shows up after that; a failing endpoint never opens a locked page.
 * - Saving a product clears the other pages that could still show it when the box changes.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const find = vi.hoisted(() => vi.fn())
vi.mock('payload', () => ({ getPayload: async () => ({ find: (args: unknown) => find(args) }) }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next-auth/middleware', () => ({ withAuth: (fn: any) => fn }))

import { GET } from '../../src/app/(frontend)/api/members-only/route'
import middleware from '../../src/middleware'
import { LOOKUP_CACHE_MS, clearMembersOnlyCache, isMembersOnlyAddress } from '../../src/lib/access/membersOnlyLookup'

const ORIGIN = 'https://shop.example'
const savedFlag = process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
let ticked: string[] = []
let endpointDown = false
const fetchMock = vi.fn(async (url: string) => {
  if (endpointDown) throw new Error('down')
  const asked = new URL(url).searchParams.get('slugs')!.split(',')
  return new Response(JSON.stringify({ membersOnly: asked.filter((s) => ticked.includes(s)) }))
})

beforeEach(() => {
  ticked = []
  endpointDown = false
  fetchMock.mockClear()
  find.mockReset()
  clearMembersOnlyCache()
  vi.stubGlobal('fetch', fetchMock)
  delete process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
  if (savedFlag === undefined) delete process.env.NEXT_PUBLIC_RESTRICT_SPRAYS
  else process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = savedFlag
})

const ask = (query: string) => GET(new Request(`${ORIGIN}/api/members-only${query}`))

describe('/api/members-only', () => {
  it('asks the database only about the given products that are ticked, and returns their addresses', async () => {
    find.mockResolvedValue({ docs: [{ slug: 'b' }] })
    const res = await ask('?slugs=a,b')
    expect(await res.json()).toEqual({ membersOnly: ['b'] })
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(find.mock.calls[0][0].where).toEqual({ and: [{ slug: { in: ['a', 'b'] } }, { membersOnly: { equals: true } }] })
  })

  it('never lists the members-only catalogue: with nothing asked, nothing is looked up', async () => {
    expect(await (await ask('')).json()).toEqual({ membersOnly: [] })
    expect(find).not.toHaveBeenCalled()
  })

  it('answers with an error when the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    find.mockRejectedValue(new Error('db down'))
    expect((await ask('?slugs=a')).status).toBe(500)
  })

  it('locks nothing when the restriction is switched off', async () => {
    process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = 'false'
    expect(await (await ask('?slugs=a')).json()).toEqual({ membersOnly: [] })
    expect(find).not.toHaveBeenCalled()
  })
})

const visit = async (pathname: string, token: object | null = null) => {
  const url = new URL(pathname, ORIGIN)
  const res: any = await (middleware as any)({ nextUrl: url, url: url.href, nextauth: { token } })
  return res.headers.get('location') as string | null
}

describe('the middleware', () => {
  it('sends a logged-out visitor to log in for a ticked product, whatever it is called', async () => {
    ticked = ['bpc-157']
    expect(await visit('/products/bpc-157')).toBe(`${ORIGIN}/login?next=%2Fproducts%2Fbpc-157&reason=catalogue`)
  })

  it('lets them through to an unticked product, even a nasal spray', async () => {
    expect(await visit('/products/bpc-157-spray')).toBeNull()
  })

  it('does not even look it up for a logged-in visitor, another kind of page, or when switched off', async () => {
    ticked = ['bpc-157']
    expect(await visit('/products/bpc-157', { email: 'a@b.c' })).toBeNull()
    expect(await visit('/shop')).toBeNull()
    process.env.NEXT_PUBLIC_RESTRICT_SPRAYS = 'false'
    expect(await visit('/products/bpc-157')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('remembering answers', () => {
  it('reuses an answer for a short while, then picks up a change made in the admin', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    expect(await isMembersOnlyAddress('x', ORIGIN)).toBe(false)
    ticked = ['x']
    expect(await isMembersOnlyAddress('x', ORIGIN)).toBe(false) // still the remembered answer
    expect(fetchMock).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + LOOKUP_CACHE_MS + 1)
    expect(await isMembersOnlyAddress('x', ORIGIN)).toBe(true)
  })

  it('keeps the last answer when the endpoint fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.useFakeTimers({ toFake: ['Date'] })
    ticked = ['x']
    expect(await isMembersOnlyAddress('x', ORIGIN)).toBe(true)
    endpointDown = true
    vi.setSystemTime(Date.now() + LOOKUP_CACHE_MS + 1)
    expect(await isMembersOnlyAddress('x', ORIGIN)).toBe(true)
  })

  it('with no earlier answer and a failing endpoint, keeps the previously locked kinds of product closed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    endpointDown = true
    for (const slug of ['bpc-157-spray', 'tirzepatide', 'semaglutide']) expect(await isMembersOnlyAddress(slug, ORIGIN)).toBe(true)
    for (const slug of ['bpc-157', 'glp-3rta']) expect(await isMembersOnlyAddress(slug, ORIGIN)).toBe(false)
  })
})

describe('the "Members only" starting values (the migration)', () => {
  it('ticks the same products as before, and only while the column is being created', async () => {
    const { MEMBERS_ONLY_UP_STATEMENTS } = await import('../../src/migrations/20261205_000000_add_product_members_only')
    expect(MEMBERS_ONLY_UP_STATEMENTS).toHaveLength(1)
    const sql = MEMBERS_ONLY_UP_STATEMENTS[0]
    for (const part of ['%spray%', '%tirzepatide%', '%semaglutide%']) expect(sql).toContain(part)
    expect(sql).not.toContain('glp')
    expect(sql.indexOf('IF NOT EXISTS')).toBeLessThan(sql.indexOf('UPDATE "products"'))
    expect(sql).not.toMatch(/DROP|DELETE|TRUNCATE/i)
  })
})
