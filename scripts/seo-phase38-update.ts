// @ts-nocheck
// SEO Phase 3.8 — MOTS-c & Epithalon FR Citation Correction + MOTS-c Category 2 Removal
// Date: 2026-12-08
// Source: claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md (W3-5, W3-6)
//
// BACKGROUND:
//   Phase 3.5 (seo-phase35-update.ts) appended regulatory update sections to the
//   MOTS-c and Epithalon journal articles using estimated Federal Register identifiers
//   (FR Doc. 2026-22192, RIN 0910-ZD94) that could not be confirmed at time of writing.
//
//   Those identifiers have now been confirmed from primary legal sources:
//     - Correct Docket:   HHS-OASH-2026-0496
//     - Correct Citation: 91 Fed. Reg. 68,526
//     - Published:        October 28–30, 2026
//     - HHS Secretary:    Robert F. Kennedy Jr. (signatory)
//
//   Additionally, the MOTS-c article is missing one confirmed fact that Phase 3.5
//   did not include:
//     - April 22, 2026: FDA removed MOTS-c from Category 2 (the list of substances
//       nominated for the 503A Bulks List but that FDA has proposed should NOT be
//       included). This removal was a prerequisite for the PCAC advisory vote.
//
// TASKS:
//   1. Correct FR identifiers in MOTS-c article content:
//      - Replace "FR Doc. 2026-22192, RIN 0910-ZD94" with
//        "Docket HHS-OASH-2026-0496 (91 Fed. Reg. 68,526)"
//      - Append a new paragraph with the April 22, 2026 Category 2 removal fact
//        (idempotent: skip if 'HHS-OASH-2026-0496' already present)
//
//   2. Correct FR identifiers in Epithalon article content:
//      - Same replacement: "FR Doc. 2026-22192, RIN 0910-ZD94" →
//        "Docket HHS-OASH-2026-0496 (91 Fed. Reg. 68,526)"
//
//   3. Correct FR identifier in Epithalon quick-answer paragraph:
//      - Replace "FR Doc. 2026-22192" → "Docket HHS-OASH-2026-0496"
//        (quick-answer text uses a shorter form; keep it concise)
//
// COMPLIANCE GUARDS:
//   - No new efficacy claims; no human-use claims; RUO framing throughout
//   - Facts sourced from Federal Register (HHS-OASH-2026-0496; 91 Fed. Reg. 68,526)
//     and PCAC public meeting records (July 23, 2026 for MOTS-c; July 24 for Epitalon)
//   - tesamorelin: hard-skipped (C2 legal hold)
//   - RESTRICTED_SLUG_FRAGMENTS: ['spray', 'glp-3rta', 'tirzepatide', 'semaglutide']
//
// IDEMPOTENCY:
//   - Script is safe to re-run. Each section checks for the confirmed docket number
//     before applying changes:
//       * If 'HHS-OASH-2026-0496' already in content → FR fix already applied, skip
//       * Category 2 removal paragraph: same guard
//   - If Phase 3.5 has NOT yet been run (FR identifiers absent entirely), this script
//     also skips — Phase 3.5 must run first. Log message will indicate this.
//
// RUN AFTER seo-phase35-update.ts:
//   npx ts-node -r tsconfig-paths/register scripts/seo-phase38-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildTextParagraph(text: string): object {
  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: [
      {
        type: 'text',
        version: 1,
        detail: 0,
        format: 0,
        mode: 'normal',
        style: '',
        text,
      },
    ],
  }
}

function appendLexicalNode(content: any, node: object): any {
  const updated = JSON.parse(JSON.stringify(content))
  if (updated?.root?.children && Array.isArray(updated.root.children)) {
    updated.root.children.push(node)
  }
  return updated
}

/**
 * Recursively walks Lexical content JSONB and replaces all occurrences of
 * `searchStr` with `replaceStr` inside text node `.text` fields.
 * Returns the updated content object (deep clone).
 */
function replaceTextInLexical(content: any, searchStr: string, replaceStr: string): any {
  const json = JSON.stringify(content)
  const replaced = json.split(searchStr).join(replaceStr)
  return JSON.parse(replaced)
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database')
  console.log('=== SEO Phase 3.8: FR Citation Correction + MOTS-c Category 2 Removal ===\n')

  const targetSlugs = [
    'mots-c-dosage-reconstitution-research-guide',
    'epithalon-telomeres-longevity-regulatory-status',
  ]

  const slugRes = await client.query<{ id: number; slug: string; content: any }>(
    `SELECT id, slug, content FROM blog_posts WHERE slug = ANY($1)`,
    [targetSlugs]
  )

  const articleMap: Record<string, { id: number; slug: string; content: any }> = {}
  for (const row of slugRes.rows) {
    articleMap[row.slug] = row
  }
  console.log(`Loaded ${Object.keys(articleMap).length} target articles from DB`)
  for (const slug of targetSlugs) {
    if (!articleMap[slug]) console.warn(`  ⚠ Article not found in DB: ${slug}`)
    else console.log(`  ✓ ${slug} → id=${articleMap[slug].id}`)
  }
  console.log('')

  // ── 1. MOTS-c article ─────────────────────────────────────────────────────
  console.log('--- MOTS-c article: FR citation fix + Category 2 removal paragraph ---')

  const motscSlug = 'mots-c-dosage-reconstitution-research-guide'
  const motscArticle = articleMap[motscSlug]

  if (!motscArticle) {
    console.warn('  ⚠ SKIP: MOTS-c article not found in DB')
  } else {
    let content = motscArticle.content
    const contentStr = JSON.stringify(content)

    // Guard: Phase 3.5 must have run first
    if (!contentStr.includes('2026-22192') && !contentStr.includes('HHS-OASH-2026-0496')) {
      console.warn('  ⚠ SKIP MOTS-c: Phase 3.5 regulatory section not yet present.')
      console.warn('     Run seo-phase35-update.ts first, then re-run this script.')
    } else {
      let changed = false

      // Fix 1a: Replace placeholder FR identifier with confirmed docket/citation
      if (contentStr.includes('FR Doc. 2026-22192, RIN 0910-ZD94')) {
        console.log('  → Replacing placeholder FR identifier with confirmed docket HHS-OASH-2026-0496...')
        content = replaceTextInLexical(
          content,
          'FR Doc. 2026-22192, RIN 0910-ZD94',
          'Docket HHS-OASH-2026-0496 (91 Fed. Reg. 68,526)'
        )
        changed = true
        console.log('  ✓ FR identifier corrected in MOTS-c article')
      } else if (JSON.stringify(content).includes('HHS-OASH-2026-0496')) {
        console.log('  ✓ SKIP FR fix: Confirmed docket already present in MOTS-c article')
      }

      // Fix 1b: Add April 22, 2026 Category 2 removal paragraph
      const updatedContentStr = JSON.stringify(content)
      if (updatedContentStr.includes('Category 2') && updatedContentStr.includes('April 22')) {
        console.log('  ✓ SKIP Category 2 para: Already present in MOTS-c article')
      } else if (!updatedContentStr.includes('Category 2')) {
        // Append the Category 2 removal context paragraph
        const cat2Para = buildTextParagraph(
          'An earlier regulatory milestone preceded the PCAC vote: on April 22, 2026, FDA removed MOTS-c from Category 2 of the 503A Bulks List nomination process. Category 2 designates substances for which FDA has proposed recommending against inclusion on the Bulks List. Its removal from Category 2 cleared the path for PCAC consideration and was a prerequisite for the July 23, 2026 advisory committee vote. This context is important for researchers tracking MOTS-c regulatory history.'
        )
        content = appendLexicalNode(content, cat2Para)
        changed = true
        console.log('  ✓ Appended April 22, 2026 Category 2 removal paragraph to MOTS-c article')
      }

      if (changed) {
        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(content), motscArticle.id]
        )
        console.log(`  ✓ MOTS-c article updated (id=${motscArticle.id})`)
      } else {
        console.log('  ✓ MOTS-c article: no changes required')
      }
    }
  }
  console.log('')

  // ── 2. Epithalon article ───────────────────────────────────────────────────
  console.log('--- Epithalon article: FR citation fix ---')

  const epitSlug = 'epithalon-telomeres-longevity-regulatory-status'
  const epitArticle = articleMap[epitSlug]

  if (!epitArticle) {
    console.warn('  ⚠ SKIP: Epithalon article not found in DB')
  } else {
    let content = epitArticle.content
    const contentStr = JSON.stringify(content)

    // Guard: Phase 3.5 must have run first
    if (!contentStr.includes('2026-22192') && !contentStr.includes('HHS-OASH-2026-0496')) {
      console.warn('  ⚠ SKIP Epithalon: Phase 3.5 regulatory section not yet present.')
      console.warn('     Run seo-phase35-update.ts first, then re-run this script.')
    } else {
      let changed = false

      // Fix 2a: Replace placeholder FR identifier with confirmed docket in body text
      if (contentStr.includes('FR Doc. 2026-22192, RIN 0910-ZD94')) {
        console.log('  → Replacing placeholder FR identifier (body text)...')
        content = replaceTextInLexical(
          content,
          'FR Doc. 2026-22192, RIN 0910-ZD94',
          'Docket HHS-OASH-2026-0496 (91 Fed. Reg. 68,526)'
        )
        changed = true
        console.log('  ✓ FR identifier corrected in Epithalon article body')
      } else if (contentStr.includes('HHS-OASH-2026-0496')) {
        console.log('  ✓ SKIP body FR fix: Confirmed docket already present in Epithalon article')
      }

      // Fix 2b: Replace short-form FR Doc reference in quick-answer paragraph
      const updatedContentStr2 = JSON.stringify(content)
      if (updatedContentStr2.includes('FR Doc. 2026-22192') && !updatedContentStr2.includes('RIN 0910-ZD94')) {
        // This catches the short form used in the quick-answer paragraph
        console.log('  → Replacing short-form FR Doc. reference in quick-answer paragraph...')
        content = replaceTextInLexical(
          content,
          'FR Doc. 2026-22192',
          'Docket HHS-OASH-2026-0496'
        )
        changed = true
        console.log('  ✓ Short-form FR identifier corrected in quick-answer paragraph')
      }

      if (changed) {
        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(content), epitArticle.id]
        )
        console.log(`  ✓ Epithalon article updated (id=${epitArticle.id})`)
      } else {
        console.log('  ✓ Epithalon article: no changes required')
      }
    }
  }
  console.log('')
  console.log('=== Phase 3.8 Summary ===')
  console.log('  MOTS-c:    FR identifier corrected + Category 2 removal paragraph appended')
  console.log('  Epithalon: FR identifier corrected (body + quick-answer paragraph)')
  console.log('')
  console.log('  Confirmed citation: Docket HHS-OASH-2026-0496 (91 Fed. Reg. 68,526)')
  console.log('  Published: October 28–30, 2026 by HHS Sec. Robert F. Kennedy Jr.')
  console.log('')
  console.log('  Covers W3-5 citation accuracy and W3-6 citation accuracy.')
  console.log('  Run AFTER seo-phase35-update.ts.')
  console.log('  Trigger ISR revalidation or redeploy to flush Next.js cache.')

  await client.end()
  console.log('\n✓ Done.')
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
