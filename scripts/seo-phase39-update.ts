/**
 * seo-phase39-update.ts
 *
 * W2-4: Full title/meta audit — floating-particles journal article
 *
 * Sets meta_title and meta_description on the floating-particles blog post.
 * This article ranks #2 by impressions (102 impressions, 4 clicks, GSC 28-day
 * report 2026-11-28). Prior scripts did not set its meta fields; phase35 added
 * content only. This script fills that gap.
 *
 * Target URL: /journal/floating-particles-reconstituted-nad-glutathione-vial
 * Table: blog_posts
 * Columns: meta_title (plain text), meta_description (plain text)
 *   — NOT localized (BlogPosts.ts: localized: false for both fields)
 *
 * Idempotency: skips the update if meta_title already matches the target value.
 *
 * Run from repo root where .env with DATABASE_URL exists:
 *   npx ts-node -r tsconfig-paths/register scripts/seo-phase39-update.ts
 */

import { Client } from 'pg'
import 'dotenv/config'

// ─── Target values ────────────────────────────────────────────────────────────

const SLUG = 'floating-particles-reconstituted-nad-glutathione-vial'

// 59 chars — fits within 60-char limit
const META_TITLE = 'Floating Particles in NAD⁺ or Glutathione Vials | Longevia'

// 152 chars — fits within 160-char limit; RUO-framed, no human-use claims
const META_DESCRIPTION =
  'Floating particles in a reconstituted NAD⁺ or glutathione research vial often indicate undissolved excipient material, not contamination. RUO guidance.'

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('=== seo-phase39-update.ts ===')
  console.log('Task: W2-4 — floating-particles blog post meta_title / meta_description')
  console.log('')

  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database\n')

  try {
    // ── 1. Find the article ──────────────────────────────────────────────────
    console.log(`--- Looking up article: ${SLUG} ---`)

    const articleRes = await client.query<{
      id: number
      title: string
      meta_title: string | null
      meta_description: string | null
    }>(
      `SELECT id, title, meta_title, meta_description
       FROM blog_posts
       WHERE slug = $1
       LIMIT 1`,
      [SLUG]
    )

    if (articleRes.rows.length === 0) {
      console.error(`  ✗ SKIP: article not found in blog_posts (slug: ${SLUG})`)
      console.error('    Ensure seo-phase36-update.ts has been run first.')
      return
    }

    const article = articleRes.rows[0]
    console.log(`  ✓ Found: id=${article.id}, title="${article.title}"`)
    console.log(`  Current meta_title: ${article.meta_title ?? '(null)'}`)
    console.log(`  Current meta_description: ${article.meta_description ?? '(null)'}`)
    console.log('')

    // ── 2. Idempotency check ─────────────────────────────────────────────────
    if (article.meta_title === META_TITLE) {
      console.log('  ✓ SKIP: meta_title already matches target — no update needed')
      return
    }

    // ── 3. Apply update ──────────────────────────────────────────────────────
    console.log('--- Applying meta_title / meta_description update ---')

    await client.query(
      `UPDATE blog_posts
       SET meta_title      = $1,
           meta_description = $2,
           updated_at      = NOW()
       WHERE id = $3`,
      [META_TITLE, META_DESCRIPTION, article.id]
    )

    console.log(`  ✓ SET meta_title: "${META_TITLE}"`)
    console.log(`  ✓ SET meta_description: "${META_DESCRIPTION}"`)
    console.log('')

    // ── 4. Verify ────────────────────────────────────────────────────────────
    console.log('--- Verification ---')
    const verifyRes = await client.query<{ meta_title: string; meta_description: string }>(
      `SELECT meta_title, meta_description FROM blog_posts WHERE id = $1`,
      [article.id]
    )
    const row = verifyRes.rows[0]
    const titleOk = row.meta_title === META_TITLE
    const descOk = row.meta_description === META_DESCRIPTION
    console.log(`  meta_title  : ${titleOk ? '✓' : '✗'} ${row.meta_title}`)
    console.log(`  meta_desc   : ${descOk ? '✓' : '✗'} ${row.meta_description}`)

    if (!titleOk || !descOk) {
      throw new Error('Verification failed — stored values do not match target values')
    }

    console.log('')
    console.log('✓ seo-phase39 complete.')
    console.log('')
    console.log('Next: commit this script, then run:')
    console.log('  npx ts-node -r tsconfig-paths/register scripts/seo-phase39-update.ts')
  } finally {
    await client.end()
  }
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
