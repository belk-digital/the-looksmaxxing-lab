// @ts-nocheck
// SEO Phase 3.7 — Tesa/IPA H1 (name field) Rewrite
// Date: 2026-12-07
// Source: claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md (W2-1)
//         claude/SEO-Phase33-Title-Meta-H1-Rewrites-2026-12-05.md (H1 fix list)
//
// SCOPE:
//   - Updates the `name` field (renders as H1) for the tesa-ipa product page only
//   - seoTitle + seoDescription for tesa-ipa were already handled in Phase 3.3
//   - Current name: "Tesa/IPA" (bare compound name, no size or descriptor)
//   - Proposed name: "Tesa/IPA — 10mg Research Vial"
//     Rationale: Complements Phase 3.3 seoTitle ("Tesa/IPA 10mg Vial | Longevia Research")
//     without duplicating it word-for-word. Adds size + "Research Vial" descriptor.
//     Standard H1 format per Phase 3.3 audit.
//
// COMPLIANCE GUARDS:
//   - Skips tesamorelin slug (GLP-1 legal hold C2)
//   - Skips any RESTRICTED_SLUG_FRAGMENTS: ['spray', 'glp-3rta', 'tirzepatide', 'semaglutide']
//   - tesa-ipa product page confirmed 🟢 Green in Phase 3.1 shortlist
//   - H1 uses "Research Vial" framing — no disease-treatment claims, no Egrifta reference,
//     no prescription-evasion language, no human-use claims
//
// COLUMN:
//   - `name` is localized: true (Payload CMS), stored as JSONB {"en": "value"}
//
// RUN:
//   npx ts-node -r tsconfig-paths/register scripts/seo-phase37-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// Safety: slugs that must never be touched
const RESTRICTED_SLUG_FRAGMENTS = ['spray', 'glp-3rta', 'tirzepatide', 'semaglutide']
const HARD_SKIP_SLUGS = ['tesamorelin']

interface H1Update {
  slug: string
  newName: string
  currentName: string // for verification logging
}

const UPDATES: H1Update[] = [
  {
    slug: 'tesa-ipa',
    currentName: 'Tesa/IPA',
    newName: 'Tesa/IPA — 10mg Research Vial',
  },
]

function isRestricted(slug: string): boolean {
  if (HARD_SKIP_SLUGS.includes(slug)) return true
  return RESTRICTED_SLUG_FRAGMENTS.some((frag) => slug.includes(frag))
}

async function run() {
  console.log('=== SEO Phase 3.7 — Tesa/IPA H1 (name) Rewrite ===')
  console.log(`Planned updates: ${UPDATES.length} product(s)`)
  console.log('Compliance: tesamorelin hard-skipped; RESTRICTED_SLUG_FRAGMENTS guarded')
  console.log('')

  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database\n')

  let totalUpdated = 0
  let totalSkipped = 0

  for (const product of UPDATES) {
    const { slug, newName, currentName } = product

    // Safety guard
    if (isRestricted(slug)) {
      console.warn(`  ⛔ HARD SKIP (restricted): ${slug}`)
      totalSkipped++
      continue
    }

    // Detect column type: JSONB or varchar
    const colTypeRes = await client.query(
      `SELECT data_type FROM information_schema.columns
       WHERE table_name = 'products' AND column_name = 'name'`
    )
    const isJsonb = colTypeRes.rows[0]?.data_type === 'jsonb'

    // Verify current value before updating (idempotent guard)
    const checkRes = await client.query(
      isJsonb
        ? `SELECT name->>'en' AS current_name FROM products WHERE slug = $1`
        : `SELECT name AS current_name FROM products WHERE slug = $1`,
      [slug]
    )

    if (checkRes.rowCount === 0) {
      console.warn(`  ⚠ SKIP (not found in DB): ${slug}`)
      totalSkipped++
      continue
    }

    const dbCurrentName = checkRes.rows[0].current_name
    if (dbCurrentName === newName) {
      console.log(`  ✓ SKIP (already set): ${slug} — name already "${newName}"`)
      totalSkipped++
      continue
    }

    console.log(`  Updating: ${slug}`)
    console.log(`    Current name: "${dbCurrentName}"`)
    console.log(`    New name:     "${newName}"`)
    console.log(`    Column type:  ${isJsonb ? 'JSONB' : 'varchar'}`)

    const res = isJsonb
      ? await client.query(
          `UPDATE products SET name = $1::jsonb, updated_at = NOW() WHERE slug = $2`,
          [JSON.stringify({ en: newName }), slug]
        )
      : await client.query(
          `UPDATE products SET name = $1, updated_at = NOW() WHERE slug = $2`,
          [newName, slug]
        )

    if (res.rowCount === 0) {
      console.warn(`  ⚠ No rows updated for: ${slug}`)
      totalSkipped++
    } else {
      console.log(`  ✓ Updated: ${slug} — ${res.rowCount} row updated`)
      totalUpdated++
    }
  }

  console.log('')
  console.log('=== Summary ===')
  console.log(`  Updated: ${totalUpdated} product(s)`)
  console.log(`  Skipped: ${totalSkipped} product(s)`)
  console.log('')
  console.log('  Phase 3.3 (seoTitle + seoDescription for tesa-ipa) already committed separately.')
  console.log('  Phase 3.7 completes W2-1: H1 rewrite to complement the Phase 3.3 title.')

  await client.end()
  console.log('\n✓ Done. Trigger ISR revalidation or redeploy to flush Next.js cache.')
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
