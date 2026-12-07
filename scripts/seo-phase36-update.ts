// @ts-nocheck
// SEO Phase 3.6 — New Articles: BPC-157 Compounding Status 2026 + GHK-Cu / AHK-Cu Regulatory Update 2026
// Date: 2026-12-07
// Source: claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md
//
// TASKS:
//   W4-1: INSERT new article — BPC-157 Research Status 2026
//           - PCAC voted 8–6, 1 abstention (July 23, 2026) for BPC-157 free base and acetate
//           - HHS interim enforcement discretion policy (FR Doc. 2026-22192, Oct 28/30 2026)
//             covers BPC-157 acetate in SC, IM, oral, and topical dosage forms
//           - Advisory vote only; not on 503A Bulks List; rulemaking pending
//           - Preclinical research framing (tissue healing, GI pathways); RUO throughout
//           - No human-use claims. No WADA assertion without verification.
//
//   W4-2: INSERT new article — GHK-Cu and AHK-Cu Regulatory Update 2026
//           - GHK-Cu removed from Category 1 and Category 2 nominations (April 2026)
//           - Nomination withdrawn by nominators; FDA intends PCAC consultation before Feb 2027
//           - GHK-Cu is NOT covered by HHS FR 2026-22192 interim policy
//             (that policy covers only the 6 July 2026 PCAC peptides)
//           - AHK-Cu (acetyl-GHK copper complex): no PCAC action; RUO-only framing
//           - No efficacy claims. No human-use claims. RUO throughout.
//
// SKIPS:
//   - Tesamorelin: GLP-1 legal-review hold (C2 attorney clearance required)
//   - GLP-3RTA: restricted slug fragment; legal hold
//   - glp-1-tissue-laxity page: standing skip order
//
// SAFETY:
//   - Idempotent: checks slug existence before INSERT; skips if already present
//   - No UPDATE to existing rows
//   - No schema changes
//   - Run from repo root where .env with DATABASE_URL exists:
//       npx ts-node -r tsconfig-paths/register scripts/seo-phase36-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// ── Lexical helpers ────────────────────────────────────────────────────────

function buildTextParagraph(text: string): object {
  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: [{ type: 'text', version: 1, detail: 0, format: 0, mode: 'normal', style: '', text }],
  }
}

function buildHeading(text: string, tag: string = 'h2'): object {
  return {
    type: 'heading',
    tag,
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: [{ type: 'text', version: 1, detail: 0, format: 0, mode: 'normal', style: '', text }],
  }
}

function buildLexicalRoot(nodes: object[]): object {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: 'ltr',
      format: '',
      indent: 0,
      children: nodes,
    },
  }
}

// ── Article content builders ───────────────────────────────────────────────

function buildBPC157Content(): object {
  return buildLexicalRoot([
    buildTextParagraph(
      'BPC-157 (Body Protection Compound-157) is a 15-amino-acid peptide fragment derived from human gastric juice protein BPC. It has been studied in preclinical animal models for tissue healing, gastric mucosal protection, and gastrointestinal-related pathways. BPC-157 is not approved by the FDA for any therapeutic use and is available from Longevia Research for research use only (RUO).'
    ),
    buildHeading('2026 PCAC Advisory Vote: What Happened'),
    buildTextParagraph(
      'On July 23, 2026, the FDA Pharmacy Compounding Advisory Committee (PCAC) voted 8–6, with 1 abstention, in favour of recommending that BPC-157 (both free base and acetate forms) be included on the 503A Bulks List for compounding. The committee\'s recommendation overrode an FDA staff recommendation against inclusion. The committee evaluated BPC-157 in the context of conditions including tissue healing and ulcerative colitis.'
    ),
    buildTextParagraph(
      'It is essential to understand what the PCAC vote means and what it does not mean. A PCAC vote is advisory only and is not binding on the FDA. Including a substance on the 503A Bulks List requires a completed rulemaking process. As of this writing, no final rule adding BPC-157 to the 503A Bulks List has been published. The advisory vote signals committee support for further consideration, but regulatory clearance for compounding remains pending.'
    ),
    buildHeading('HHS Interim Enforcement Discretion Policy (FR 2026-22192)'),
    buildTextParagraph(
      'On October 28–30, 2026, the U.S. Department of Health and Human Services (HHS) published an interim enforcement discretion policy in the Federal Register (FR Doc. 2026-22192, RIN 0910-ZD94). BPC-157 acetate is among the substances covered by this interim policy.'
    ),
    buildTextParagraph(
      'Under this interim policy, FDA intends to exercise enforcement discretion for 503A compounding pharmacies that compound BPC-157 acetate in certain specified dosage forms: subcutaneous injectable, intramuscular injectable, oral, and topical. The policy is subject to ten conditions described in the Federal Register document.'
    ),
    buildTextParagraph(
      'This is an interim policy only. It does not add BPC-157 to the 503A Bulks List, does not constitute FDA approval, and does not establish a right to compound. The interim policy may be modified or withdrawn at any time. Other substances covered by the same interim policy include Epitalon, KPV, MOTS-c, Semax, and TB-500.'
    ),
    buildHeading('What This Means for the Research Context'),
    buildTextParagraph(
      'BPC-157 is not on the FDA 503A Bulks List as of this writing. It is not FDA-approved for any clinical indication. The PCAC vote and the HHS interim enforcement policy are relevant to 503A compounding pharmacies; they do not change the research-use-only status of BPC-157 supplied for laboratory research. Researchers and institutions should consult current Federal Register publications and FDA guidance for the most authoritative and current regulatory information.'
    ),
    buildTextParagraph(
      'No human-use claim should be drawn from preclinical findings. Animal model results do not translate automatically to human outcomes. Research protocols for BPC-157 typically involve reconstitution with bacteriostatic water and controlled storage conditions; Longevia\'s reconstitution guidance covers general peptide handling.'
    ),
    buildHeading('Preclinical Research Background'),
    buildTextParagraph(
      'Published preclinical literature has examined BPC-157 in rat and mouse models in the contexts of gastric mucosal injury, intestinal anastomosis healing, tendon repair, and neuroprotective endpoints, among others. These studies are conducted in animal models and do not constitute evidence of safety or efficacy in humans. No clinical trials establishing safety or efficacy in human subjects have been completed and publicly reported for BPC-157 as of this writing.'
    ),
    buildTextParagraph(
      'Researchers using BPC-157 in in vitro or animal model studies should consult applicable institutional protocols and current primary literature. Longevia Research\'s BPC-157 product page and Certificate of Analysis provide product identity and purity specifications for research purposes.'
    ),
    buildHeading('Regulatory Summary'),
    buildTextParagraph(
      'This regulatory summary reflects information available as of December 2026 and is provided for research informational purposes only. Regulatory status can change; researchers should consult current Federal Register publications and FDA guidance for authoritative and current information. BPC-157 is sold by Longevia Research for research use only (RUO) and is not approved for human therapeutic use.'
    ),
  ])
}

function buildGHKCuContent(): object {
  return buildLexicalRoot([
    buildTextParagraph(
      'GHK-Cu (glycyl-L-histidyl-L-lysine copper complex) and AHK-Cu (acetyl-glycyl-L-histidyl-L-lysine copper complex) are copper-binding peptides studied in preclinical research contexts. This article summarises the current U.S. regulatory status of GHK-Cu, the pending regulatory process, and the research-use-only context for both compounds. Neither GHK-Cu nor AHK-Cu is approved by the FDA for any therapeutic use.'
    ),
    buildHeading('GHK-Cu: Removed from Category 1 and Category 2 Nominations (April 2026)'),
    buildTextParagraph(
      'As of April 2026, GHK-Cu was removed from both Category 1 and Category 2 nominations on the FDA\'s 503A Bulks List process. The nomination was withdrawn by the nominators. This removal reflects a change in the administrative process and does not constitute an FDA determination of safety or efficacy in either direction.'
    ),
    buildTextParagraph(
      'According to FDA sources updated April 22, 2026, FDA intends to consult the Pharmacy Compounding Advisory Committee (PCAC) regarding GHK-Cu before the end of February 2027. No PCAC vote on GHK-Cu has been held as of this writing. The process remains ongoing, and researchers should monitor FDA sources for updates to the timeline and outcome.'
    ),
    buildHeading('What GHK-Cu Is Not Covered By'),
    buildTextParagraph(
      'GHK-Cu is not covered by the HHS interim enforcement discretion policy published in the Federal Register as FR Doc. 2026-22192 (October 28–30, 2026). That interim policy covers only the six substances for which PCAC votes were held in July 2026: BPC-157, Epitalon, KPV, MOTS-c, Semax, and TB-500. Because no PCAC vote on GHK-Cu has been held, it does not fall within the scope of that interim policy.'
    ),
    buildHeading('AHK-Cu: Research Context'),
    buildTextParagraph(
      'AHK-Cu (acetyl-GHK copper complex) is a derivative copper peptide. No specific FDA PCAC action has been taken on AHK-Cu as of this writing. AHK-Cu has been studied alongside GHK-Cu in preclinical research contexts, particularly in skin biology and connective tissue studies. It is available from Longevia Research for research use only (RUO) and is not approved for any therapeutic use.'
    ),
    buildTextParagraph(
      'Researchers working with AHK-Cu should note that it is a structurally distinct compound from GHK-Cu. Any regulatory developments affecting GHK-Cu do not automatically apply to AHK-Cu. Researchers should consult primary literature and applicable institutional protocols.'
    ),
    buildHeading('Preclinical Research Background'),
    buildTextParagraph(
      'GHK-Cu has been examined in preclinical literature in the contexts of skin wound healing, anti-inflammatory signalling pathways, and connective tissue remodelling in cell and animal models. These findings come from preclinical studies and do not establish clinical efficacy or safety in humans. No human clinical trials establishing safety or efficacy for GHK-Cu have been completed and publicly reported as of this writing.'
    ),
    buildTextParagraph(
      'AHK-Cu shares structural elements with GHK-Cu and has been examined in some of the same preclinical contexts, particularly skin and connective tissue biology. The same caveats apply: preclinical findings do not translate automatically to human outcomes, and no human clinical data exists as of this writing.'
    ),
    buildHeading('Regulatory Summary'),
    buildTextParagraph(
      'This regulatory summary reflects information available as of December 2026 and is provided for research informational purposes only. The regulatory pathway for GHK-Cu is ongoing; a PCAC consultation is expected before February 2027, but the outcome and timeline are not known. Neither GHK-Cu nor AHK-Cu is covered by the HHS October 2026 interim enforcement discretion policy (FR 2026-22192). Both compounds are sold by Longevia Research for research use only (RUO) and are not approved for human therapeutic use. Researchers should consult current Federal Register publications and FDA guidance for authoritative and current regulatory information.'
    ),
  ])
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('Connected to database.')

  try {
    // ── 0. Discover schema ─────────────────────────────────────────────────
    console.log('\n--- Schema inspection ---')
    const colRes = await client.query<{ column_name: string }>(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'blog_posts'
      ORDER BY ordinal_position
    `)
    const blogPostCols = colRes.rows.map((r) => r.column_name)
    console.log('blog_posts columns:', blogPostCols.join(', '))

    // ── 1. Resolve a valid author_id (use first user found) ───────────────
    console.log('\n--- Resolving author_id ---')
    const userRes = await client.query<{ id: number; email: string }>(
      `SELECT id, email FROM users ORDER BY id LIMIT 1`
    )
    if (!userRes.rows.length) {
      throw new Error('No users found in DB — cannot populate author_id (required field)')
    }
    const authorId = userRes.rows[0].id
    console.log(`  ✓ author_id = ${authorId} (${userRes.rows[0].email})`)

    // ── 2. Resolve a valid featured_image_id (use first blog-media row) ───
    console.log('\n--- Resolving featured_image_id ---')
    const mediaRes = await client.query<{ id: number; filename: string }>(
      `SELECT id, filename FROM blog_media ORDER BY id LIMIT 1`
    )
    let featuredImageId: number | null = null
    if (mediaRes.rows.length) {
      featuredImageId = mediaRes.rows[0].id
      console.log(`  ✓ featured_image_id = ${featuredImageId} (${mediaRes.rows[0].filename})`)
    } else {
      console.warn('  ⚠ No blog_media rows found. featured_image will be NULL — may require manual update in CMS admin.')
    }

    // ── 3. W4-1: BPC-157 Research Status 2026 ────────────────────────────
    console.log('\n--- W4-1: BPC-157 Research Status 2026 ---')
    const bpcSlug = 'bpc-157-compounding-status-2026'

    const bpcExisting = await client.query<{ id: number }>(
      `SELECT id FROM blog_posts WHERE slug = $1`,
      [bpcSlug]
    )
    if (bpcExisting.rows.length) {
      console.log(`  ✓ W4-1 SKIP: article slug '${bpcSlug}' already exists (id=${bpcExisting.rows[0].id}) — idempotent skip`)
    } else {
      const bpcContent = buildBPC157Content()
      const bpcExcerpt =
        'BPC-157 is a 15-amino-acid research peptide studied in preclinical models for tissue healing and GI-related pathways. In July 2026, the FDA Pharmacy Compounding Advisory Committee voted 8–6 in favour of recommending 503A Bulks List inclusion. An HHS interim enforcement discretion policy (FR 2026-22192) covers BPC-157 acetate compounding. Neither action constitutes FDA approval. For research use only.'

      const bpcInsertResult = await client.query<{ id: number }>(
        `INSERT INTO blog_posts (
          slug, title, author_id, featured_image_id, excerpt, content,
          status, category, published_at, meta_title, meta_description,
          focus_keyphrase, keywords, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6::jsonb,
          $7, $8, NOW(), $9, $10,
          $11, $12, NOW(), NOW()
        )
        RETURNING id`,
        [
          bpcSlug,
          'BPC-157 Compounding Status 2026: PCAC Vote, HHS Interim Policy, and Research Context',
          authorId,
          featuredImageId,
          bpcExcerpt,
          JSON.stringify(bpcContent),
          'published',
          'Emerging',
          'BPC-157 Compounding Status 2026: PCAC Advisory Vote and HHS Interim Policy | Longevia Research',
          bpcExcerpt,
          'BPC-157 compounding status 2026',
          'BPC-157, BPC-157 compounding, BPC-157 FDA 2026, BPC-157 PCAC vote, BPC-157 503A bulks list, BPC-157 HHS interim policy, BPC-157 research peptide, BPC-157 regulatory update',
        ]
      )
      console.log(`  ✓ W4-1 INSERT: slug='${bpcSlug}' id=${bpcInsertResult.rows[0].id}`)
      console.log('           PCAC 8-6 vote (Jul 23 2026), HHS FR 2026-22192 coverage (acetate; SC/IM/oral/topical)')
    }

    // ── 4. W4-2: GHK-Cu and AHK-Cu Regulatory Update 2026 ────────────────
    console.log('\n--- W4-2: GHK-Cu and AHK-Cu Regulatory Update 2026 ---')
    const ghkSlug = 'ghk-cu-ahk-cu-regulatory-update-2026'

    const ghkExisting = await client.query<{ id: number }>(
      `SELECT id FROM blog_posts WHERE slug = $1`,
      [ghkSlug]
    )
    if (ghkExisting.rows.length) {
      console.log(`  ✓ W4-2 SKIP: article slug '${ghkSlug}' already exists (id=${ghkExisting.rows[0].id}) — idempotent skip`)
    } else {
      const ghkContent = buildGHKCuContent()
      const ghkExcerpt =
        'GHK-Cu (glycyl-L-histidyl-L-lysine copper complex) was removed from FDA 503A Bulks List Category 1 and Category 2 nominations in April 2026 after nominators withdrew the submission. FDA intends PCAC consultation before February 2027. GHK-Cu is not covered by the October 2026 HHS interim enforcement discretion policy (FR 2026-22192). AHK-Cu has no specific PCAC action. Both are research use only.'

      const ghkInsertResult = await client.query<{ id: number }>(
        `INSERT INTO blog_posts (
          slug, title, author_id, featured_image_id, excerpt, content,
          status, category, published_at, meta_title, meta_description,
          focus_keyphrase, keywords, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6::jsonb,
          $7, $8, NOW(), $9, $10,
          $11, $12, NOW(), NOW()
        )
        RETURNING id`,
        [
          ghkSlug,
          'GHK-Cu and AHK-Cu Regulatory Update 2026: Category Removal, Pending PCAC Review, and Research Context',
          authorId,
          featuredImageId,
          ghkExcerpt,
          JSON.stringify(ghkContent),
          'published',
          'Emerging',
          'GHK-Cu and AHK-Cu Regulatory Update 2026 | Longevia Research',
          ghkExcerpt,
          'GHK-Cu regulatory update 2026',
          'GHK-Cu, GHK-Cu FDA 2026, GHK-Cu 503A bulks list, GHK-Cu PCAC 2027, AHK-Cu, AHK-Cu regulatory, copper peptide regulatory update, GHK-Cu compounding status',
        ]
      )
      console.log(`  ✓ W4-2 INSERT: slug='${ghkSlug}' id=${ghkInsertResult.rows[0].id}`)
      console.log('           GHK-Cu removed from Cat 1/2 (Apr 2026), PCAC pending Feb 2027; not in FR 2026-22192')
    }

    console.log('\n✅ Phase 3.6 complete.')
    console.log('  W4-1: BPC-157 compounding status article — slug=bpc-157-compounding-status-2026')
    console.log('  W4-2: GHK-Cu and AHK-Cu regulatory update article — slug=ghk-cu-ahk-cu-regulatory-update-2026')
    console.log('\nNOTE: If featured_image_id was set to the first blog_media row,')
    console.log('      update the featured image to an appropriate image via the CMS admin.')
  } finally {
    await client.end()
  }
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
