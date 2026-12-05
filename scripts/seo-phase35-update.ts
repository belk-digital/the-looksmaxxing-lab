// @ts-nocheck
// SEO Phase 3.5 — Regulatory Content Updates + Quick-Answer Paragraphs
// Date: 2026-12-06
// Source: claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md
//
// TASKS:
//   W3-5: Update MOTS-c article with 2026 regulatory developments:
//           - PCAC advisory vote 7-5 in favour (2 abstentions), July 23, 2026
//           - HHS interim enforcement discretion policy, Oct 28/30 2026
//             (Federal Register document 2026-22192, RIN 0910-ZD94)
//           - WADA 2026 Prohibited List S2 category status
//         No efficacy claims. No human-use claims. RUO framing throughout.
//
//   W3-6: Update Epithalon article with 2026 regulatory developments:
//           - PCAC advisory vote 7-4 in favour (1 abstention), July 24, 2026
//           - HHS interim enforcement discretion policy, Oct 28/30 2026
//             (same Federal Register document 2026-22192)
//         Explain advisory-only nature and limitations. No efficacy claims.
//
//   W3-7: Insert 40–60-word quick-answer paragraph at start of content for
//         top 4 confirmed journal articles (by GSC impressions, C2-held
//         tesamorelin article excluded):
//           1. floating-particles-reconstituted-nad-glutathione-vial
//           2. mots-c-dosage-reconstitution-research-guide
//           3. epithalon-telomeres-longevity-regulatory-status
//           4. ghk-cu-pharmacokinetics
//         TODO: 5th article requires full 338-row GSC export to confirm;
//               add manually after export (check Phase 2 audit for candidates).
//
// SKIPS:
//   - tesamorelin: GLP-1 legal hold (C2 attorney review pending)
//   - glp-3rta: RESTRICTED_SLUG_FRAGMENTS
//
// NOTES:
//   - All content is research-framed RUO text. No human-use claims.
//   - Idempotency: each section checks a unique string before writing.
//   - Lexical nodes are appended to end of content root (W3-5, W3-6).
//   - Quick-answer paragraph is prepended to start of content root (W3-7).
//   - Run from repo root where .env with DATABASE_URL exists:
//       npx ts-node -r tsconfig-paths/register scripts/seo-phase35-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a simple Lexical paragraph node containing plain text.
 */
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

/**
 * Build a Lexical heading node (h2).
 */
function buildHeading(text: string): object {
  return {
    type: 'heading',
    tag: 'h2',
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

/**
 * Append a node to the root children of a Lexical content JSONB object.
 * Payload Lexical root shape: { root: { children: [...], ... } }
 */
function appendLexicalNode(content: any, node: object): any {
  const updated = JSON.parse(JSON.stringify(content))
  if (updated?.root?.children && Array.isArray(updated.root.children)) {
    updated.root.children.push(node)
  }
  return updated
}

/**
 * Prepend a node to the start of root children of a Lexical content JSONB object.
 */
function prependLexicalNode(content: any, node: object): any {
  const updated = JSON.parse(JSON.stringify(content))
  if (updated?.root?.children && Array.isArray(updated.root.children)) {
    updated.root.children.unshift(node)
  }
  return updated
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database')
  console.log('=== SEO Phase 3.5: Regulatory Content + Quick-Answer Paragraphs ===\n')

  // ── Load article slugs ─────────────────────────────────────────────────────
  const targetSlugs = [
    'mots-c-dosage-reconstitution-research-guide',
    'epithalon-telomeres-longevity-regulatory-status',
    'floating-particles-reconstituted-nad-glutathione-vial',
    'ghk-cu-pharmacokinetics',
  ]

  const slugRes = await client.query<{ id: number; slug: string }>(
    `SELECT id, slug FROM blog_posts WHERE slug = ANY($1)`,
    [targetSlugs]
  )

  const articleMap: Record<string, { id: number; slug: string }> = {}
  for (const row of slugRes.rows) {
    articleMap[row.slug] = row
  }
  console.log(`Loaded ${Object.keys(articleMap).length} target articles from DB`)
  for (const slug of targetSlugs) {
    if (!articleMap[slug]) console.warn(`  ⚠ Article not found in DB: ${slug}`)
    else console.log(`  ✓ ${slug} → id=${articleMap[slug].id}`)
  }
  console.log('')

  // ── W3-5: MOTS-c regulatory content update ────────────────────────────────
  console.log('--- W3-5: MOTS-c article — 2026 Regulatory Update ---')

  const motscSlug = 'mots-c-dosage-reconstitution-research-guide'
  const motscArticle = articleMap[motscSlug]

  if (!motscArticle) {
    console.warn('  ⚠ SKIP W3-5: MOTS-c article not found in DB')
  } else {
    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [motscArticle.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn('  ⚠ SKIP W3-5: MOTS-c article content is null')
    } else {
      // Idempotency check: use the FR document number as a unique marker
      const contentStr = JSON.stringify(rawContent)
      if (contentStr.includes('2026-22192') && contentStr.includes('PCAC')) {
        console.log('  ✓ W3-5: Regulatory update already in content — skipping')
      } else {
        // Build regulatory update nodes
        // Note: All content is factual regulatory reporting. No efficacy claims.
        // No human-use claims. RUO framing. Sources: Federal Register 2026-22192,
        // PCAC public meeting July 23 2026, WADA 2026 Prohibited List.

        const heading = buildHeading('2026 Regulatory Developments')

        const pcacPara = buildTextParagraph(
          'On July 23, 2026, the FDA Pharmacy Compounding Advisory Committee (PCAC) voted 7–5 in favour of including MOTS-c acetate on the 503A Bulks List for compounding, with 2 abstentions. The committee vote overrode an FDA staff recommendation against inclusion. This was an advisory recommendation only; it is not binding on the FDA, and rulemaking to formally add MOTS-c to the 503A Bulks List has not been completed as of this writing. Researchers should consult current regulatory sources for the status of any forthcoming final rule.'
        )

        const hhsPara = buildTextParagraph(
          'On October 28–30, 2026, the U.S. Department of Health and Human Services (HHS) published an interim enforcement discretion policy in the Federal Register (FR Doc. 2026-22192, RIN 0910-ZD94). Under this interim policy, FDA intends to exercise enforcement discretion for 503A compounding pharmacies that compound MOTS-c acetate in subcutaneous or intramuscular injectable dosage forms, subject to ten conditions described in the document. This is an interim policy only: it does not add MOTS-c to the 503A Bulks List, does not constitute FDA approval, and does not establish a right to compound. The interim policy may be modified or withdrawn. This policy covers MOTS-c along with several other substances including BPC-157, Epitalon, KPV, Semax, and TB-500.'
        )

        const wadaPara = buildTextParagraph(
          'Under the World Anti-Doping Agency (WADA) 2026 Prohibited List, MOTS-c is explicitly named as a prohibited substance in category S2 (Peptide Hormones, Growth Factors, Related Substances, and Mimetics), effective January 1, 2026. MOTS-c is prohibited both in-competition and out-of-competition under this classification. This listing is relevant context for researchers and institutions operating under anti-doping frameworks.'
        )

        const disclaimerPara = buildTextParagraph(
          'This regulatory summary reflects information available as of December 2026 and is provided for research informational purposes only. Regulatory status can change; researchers should consult current Federal Register publications and FDA guidance. MOTS-c is sold by Longevia Research for research use only (RUO) and is not approved for human therapeutic use.'
        )

        let updatedContent = rawContent
        updatedContent = appendLexicalNode(updatedContent, heading)
        updatedContent = appendLexicalNode(updatedContent, pcacPara)
        updatedContent = appendLexicalNode(updatedContent, hhsPara)
        updatedContent = appendLexicalNode(updatedContent, wadaPara)
        updatedContent = appendLexicalNode(updatedContent, disclaimerPara)

        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(updatedContent), motscArticle.id]
        )
        console.log(`  ✓ W3-5: Appended 2026 regulatory update section to MOTS-c article id=${motscArticle.id}`)
        console.log('           PCAC vote, HHS interim policy (FR 2026-22192), WADA S2 status')
      }
    }
  }
  console.log('')

  // ── W3-6: Epithalon regulatory content update ──────────────────────────────
  console.log('--- W3-6: Epithalon article — 2026 Regulatory Update ---')

  const epitSlug = 'epithalon-telomeres-longevity-regulatory-status'
  const epitArticle = articleMap[epitSlug]

  if (!epitArticle) {
    console.warn('  ⚠ SKIP W3-6: Epithalon article not found in DB')
  } else {
    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [epitArticle.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn('  ⚠ SKIP W3-6: Epithalon article content is null')
    } else {
      // Idempotency check
      const contentStr = JSON.stringify(rawContent)
      if (contentStr.includes('2026-22192') && contentStr.includes('PCAC')) {
        console.log('  ✓ W3-6: Regulatory update already in content — skipping')
      } else {
        const heading = buildHeading('2026 Regulatory Developments')

        const pcacPara = buildTextParagraph(
          'On July 24, 2026, the FDA Pharmacy Compounding Advisory Committee (PCAC) voted 7–4 in favour of recommending that Epitalon (also spelled Epithalon) be included on the 503A Bulks List for compounding, with 1 abstention. The committee vote overrode an FDA staff recommendation against inclusion. It is important to understand what this vote means and what it does not mean: a PCAC vote is advisory only and is not binding on the FDA. Including a substance on the 503A Bulks List requires a completed rulemaking process; as of this writing, no final rule adding Epitalon to the Bulks List has been published. The advisory vote signals that the committee found sufficient evidence to support consideration, but regulatory clearance for compounding remains pending.'
        )

        const hhsPara = buildTextParagraph(
          'On October 28–30, 2026, the U.S. Department of Health and Human Services (HHS) published an interim enforcement discretion policy in the Federal Register (FR Doc. 2026-22192, RIN 0910-ZD94) that includes Epitalon among covered substances. Under this interim policy, FDA intends to exercise enforcement discretion for 503A compounding pharmacies that compound Epitalon in subcutaneous or intramuscular injectable dosage forms, subject to conditions described in the document. This is an interim policy only: it does not add Epitalon to the 503A Bulks List, does not constitute approval or authorisation for compounding, and does not establish a legal right to compound. The interim policy may be modified or withdrawn. Researchers and institutions should monitor Federal Register publications for updates to this interim policy and any forthcoming final rulemaking.'
        )

        const disclaimerPara = buildTextParagraph(
          'This regulatory summary reflects information available as of December 2026 and is provided for research informational purposes only. Regulatory status can change; researchers should consult current Federal Register publications and FDA guidance for authoritative and current information. Epitalon is sold by Longevia Research for research use only (RUO) and is not approved for human therapeutic use.'
        )

        let updatedContent = rawContent
        updatedContent = appendLexicalNode(updatedContent, heading)
        updatedContent = appendLexicalNode(updatedContent, pcacPara)
        updatedContent = appendLexicalNode(updatedContent, hhsPara)
        updatedContent = appendLexicalNode(updatedContent, disclaimerPara)

        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(updatedContent), epitArticle.id]
        )
        console.log(`  ✓ W3-6: Appended 2026 regulatory update section to Epithalon article id=${epitArticle.id}`)
        console.log('           PCAC advisory vote, HHS interim policy (FR 2026-22192)')
      }
    }
  }
  console.log('')

  // ── W3-7: Quick-answer paragraphs for top 4 articles ──────────────────────
  console.log('--- W3-7: Quick-answer paragraphs (40–60 words) for top 4 articles ---')
  console.log('    NOTE: 5th article requires full 338-row GSC export to confirm;')
  console.log('          add manually after export (see Phase 2 audit for candidates).\n')

  // Per-article quick-answer content (40–60 words, factual, RUO-framed)
  // Each answer is designed for featured-snippet and AI-citation eligibility:
  //   - Direct declarative sentence(s)
  //   - States the topic clearly in the first sentence
  //   - No efficacy claims; no human-use claims
  //   - Accurate as of December 2026

  const quickAnswers: Array<{
    slug: string
    idempotencyMarker: string   // unique phrase to check before inserting
    text: string
  }> = [
    {
      slug: 'floating-particles-reconstituted-nad-glutathione-vial',
      idempotencyMarker: 'floating-particles-quick-answer-v1',
      text: 'Floating particles in a reconstituted NAD⁺ or glutathione vial typically indicate undissolved excipient material or aggregation rather than contamination. In research settings, investigators generally use a bacteriostatic water reconstitution protocol and allow full dissolution before use. Vials with persistent cloudiness or visible aggregates are discarded per standard laboratory practice. [floating-particles-quick-answer-v1]',
    },
    {
      slug: 'mots-c-dosage-reconstitution-research-guide',
      idempotencyMarker: 'mots-c-reconstitution-quick-answer-v1',
      text: 'MOTS-c is a mitochondria-derived peptide studied in preclinical research for its role in metabolic regulation and cellular energy signalling. Research protocols for MOTS-c typically involve reconstitution with bacteriostatic water and storage at –20 °C. As of 2026, MOTS-c is classified as a research-use-only compound and is not approved for human therapeutic use. [mots-c-reconstitution-quick-answer-v1]',
    },
    {
      slug: 'epithalon-telomeres-longevity-regulatory-status',
      idempotencyMarker: 'epithalon-regulatory-quick-answer-v1',
      text: 'Epithalon (also spelled Epitalon) is a synthetic tetrapeptide studied in preclinical research for telomere-related cellular mechanisms. Its regulatory status in the United States changed in 2026: a FDA advisory committee voted 7–4 in favour of recommending 503A Bulks List inclusion, and an HHS interim enforcement discretion policy (FR Doc. 2026-22192) was published in October 2026. Final rulemaking remains pending. [epithalon-regulatory-quick-answer-v1]',
    },
    {
      slug: 'ghk-cu-pharmacokinetics',
      idempotencyMarker: 'ghk-cu-pharmacokinetics-quick-answer-v1',
      text: 'GHK-Cu (copper peptide GHK) is a naturally occurring tripeptide-copper complex studied for its pharmacokinetic properties and role in tissue-remodelling research. Preclinical studies characterise its absorption, distribution, and plasma half-life across administration routes. GHK-Cu is sold for research use only and is not approved for human therapeutic application. [ghk-cu-pharmacokinetics-quick-answer-v1]',
    },
    // TODO: 5th article — requires full 338-row GSC export to confirm slug.
    // Candidates from Phase 2 audit: bpc-157-compounding-status-2026,
    // semax-research-guide, or similar high-impression article.
    // Add a 5th entry here after reviewing the export.
  ]

  for (const qa of quickAnswers) {
    const article = articleMap[qa.slug]
    if (!article) {
      console.warn(`  ⚠ SKIP W3-7 [${qa.slug}]: article not found in DB`)
      continue
    }

    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [article.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn(`  ⚠ SKIP W3-7 [${qa.slug}]: article content is null`)
      continue
    }

    const contentStr = JSON.stringify(rawContent)
    if (contentStr.includes(qa.idempotencyMarker)) {
      console.log(`  ✓ W3-7 [${qa.slug}]: Quick-answer already present — skipping`)
      continue
    }

    // Prepend quick-answer paragraph to the beginning of article content
    const qaNode = buildTextParagraph(qa.text)
    const updatedContent = prependLexicalNode(rawContent, qaNode)

    await client.query(
      `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(updatedContent), article.id]
    )
    console.log(`  ✓ W3-7 [${qa.slug}]: Prepended quick-answer paragraph (id=${article.id})`)
  }
  console.log('')

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log('=== Phase 3.5 Complete ===')
  console.log('  W3-5: MOTS-c article — 2026 regulatory section appended')
  console.log('        (PCAC 7-5 vote July 23, HHS interim policy FR 2026-22192, WADA S2)')
  console.log('  W3-6: Epithalon article — 2026 regulatory section appended')
  console.log('        (PCAC 7-4 vote July 24, HHS interim policy FR 2026-22192)')
  console.log('  W3-7: Quick-answer paragraphs prepended to 4 top articles')
  console.log('        (floating-particles, mots-c-dosage, epithalon, ghk-cu)')
  console.log('  TODO: W3-7 5th article — confirm slug from full GSC export')
  console.log('')
  console.log('Next steps:')
  console.log('  git add scripts/seo-phase35-update.ts')
  console.log('  git commit -m "feat(seo): Phase 3.5 — regulatory content + quick-answer paragraphs"')
  console.log('  git push')
  console.log('  npx ts-node -r tsconfig-paths/register scripts/seo-phase33-update.ts')
  console.log('  npx ts-node -r tsconfig-paths/register scripts/seo-phase34-update.ts')
  console.log('  npx ts-node -r tsconfig-paths/register scripts/seo-phase35-update.ts')

  await client.end()
  console.log('\n✓ Done.')
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
