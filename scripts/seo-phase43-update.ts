// @ts-nocheck
// SEO Phase 4.3 — W3-6: Content Update — Epithalon Article Regulatory Section
// Adds HHS October 2026 interim enforcement discretion policy paragraph
// to the existing "The 2026 FDA regulatory review" section.
// Target: /journal/epithalon-telomeres-longevity-regulatory-status
//
// Strategy:
//   1. Find the paragraph containing the anchor text about Semax/PCAC session
//   2. If the HHS October 2026 idempotency marker already exists, skip (already done)
//   3. Insert a new paragraph immediately AFTER the anchor paragraph
//
// The new paragraph is strictly factual RUO content. It describes:
//   - HHS interim enforcement discretion announced October 28, 2026
//   - Six covered peptides: HHS lists the compound as "Epitalon" (same substance)
//   - 503A pharmacy/licensed physician framing
//   - No route-specific restriction for Epitalon (unlike MOTS-c, which had injectable-only)
//   - Explicitly NOT FDA approval, NOT Bulks List addition
//   - Interim: pending formal rulemaking, revocable
//   - Distinct from and supplementary to the PCAC vote already described in article
//   - Practical RUO research position unchanged

import { Client } from 'pg'
import 'dotenv/config'

function makeTextNode(text: string) {
  return {
    type: 'text',
    version: 1,
    detail: 0,
    format: 0,
    mode: 'normal',
    style: '',
    text,
  }
}

function makeParagraph(textNodes: object[]) {
  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: textNodes,
  }
}

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()

  try {
    const TARGET_SLUG = 'epithalon-telomeres-longevity-regulatory-status'

    // Idempotency: a unique string from the new content that cannot appear
    // in the original article. If present, we have already run this update.
    const IDEMPOTENCY_MARKER =
      'Epithalon is listed in the HHS policy as “Epitalon”'

    // Anchor: text that uniquely identifies the paragraph we insert after.
    // This paragraph closes the PCAC session context and transitions out of
    // the regulatory review section — ideal insertion point for the HHS policy.
    const ANCHOR_TEXT =
      'Semax, discussed on Longevia’s Semax vs. Selank comparison, was reviewed in the same July 24, 2026 PCAC session'

    // ── 1. Fetch current content ──────────────────────────────────────────
    const { rows } = await client.query(
      `SELECT id, content FROM blog_posts WHERE slug = $1`,
      [TARGET_SLUG]
    )

    if (rows.length === 0) {
      console.error(`ERROR: No blog_post found with slug "${TARGET_SLUG}"`)
      process.exit(1)
    }

    const row = rows[0]
    const postId: string = row.id
    const contentRaw = row.content

    let doc: any
    try {
      doc = typeof contentRaw === 'string' ? JSON.parse(contentRaw) : contentRaw
    } catch (e) {
      console.error('ERROR: Failed to parse content JSON:', e)
      process.exit(1)
    }

    const paragraphs: any[] = doc?.root?.children ?? []

    // ── 2. Idempotency check ──────────────────────────────────────────────
    const alreadyDone = paragraphs.some((p: any) => {
      const str = JSON.stringify(p)
      return str.includes(IDEMPOTENCY_MARKER)
    })

    if (alreadyDone) {
      console.log('SKIP: HHS Epitalon policy paragraph already present. No changes made.')
      return
    }

    // ── 3. Find anchor paragraph ──────────────────────────────────────────
    const anchorIdx = paragraphs.findIndex((p: any) => {
      const str = JSON.stringify(p)
      return str.includes(ANCHOR_TEXT)
    })

    if (anchorIdx === -1) {
      console.error(`ERROR: Anchor paragraph not found. Text searched: "${ANCHOR_TEXT}"`)
      process.exit(1)
    }

    console.log(`Found anchor paragraph at index ${anchorIdx}.`)

    // ── 4. Build the new paragraph ────────────────────────────────────────
    //
    // Key factual points to convey:
    //  - HHS announced October 28, 2026 interim enforcement discretion policy
    //  - Covers six peptides; HHS spells this compound "Epitalon" (same substance as Epithalon)
    //  - 503A pharmacies / licensed physicians framing only
    //  - No route-specific restriction stated for Epitalon in the policy (unlike MOTS-c)
    //  - NOT a Bulks List addition; NOT FDA drug approval; interim and revocable
    //  - A separate regulatory event from the PCAC vote; both are part of the 2026 regulatory cycle
    //  - Research use position unchanged
    //
    const newParagraph = makeParagraph([
      makeTextNode(
        'A separate but related development followed in October 2026. On October 28, 2026, HHS announced an interim enforcement discretion policy covering six peptides for compounding under section 503A of the Federal Food, Drug, and Cosmetic Act by licensed pharmacies acting on valid prescriptions from licensed physicians. Epithalon is listed in the HHS policy as “Epitalon”—an alternative transliteration of the same tetrapeptide—with no route-specific restriction stated, distinguishing it from other compounds in the same policy that carried administration-route limitations. This policy does not constitute FDA drug approval, does not add Epitalon to the official 503A Bulks List, and is explicitly interim: it remains in effect pending formal rulemaking and may be revised or revoked. The October 2026 HHS policy is a distinct regulatory event from the July 2026 PCAC favorable vote described above; both belong to the same 2026 cycle of heightened federal regulatory attention on peptide compounding. Neither development changes the research-use-only status of Epithalon as a commercially available substance, and neither authorizes consumer sale, self-administration, or clinical use outside a licensed prescriber relationship.'
      ),
    ])

    // ── 5. Insert after anchor ────────────────────────────────────────────
    paragraphs.splice(anchorIdx + 1, 0, newParagraph)
    doc.root.children = paragraphs

    // ── 6. Write back ─────────────────────────────────────────────────────
    const updatedContent = JSON.stringify(doc)

    await client.query(
      `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [updatedContent, postId]
    )

    console.log(`SUCCESS: HHS Epitalon policy paragraph inserted after anchor (index ${anchorIdx}).`)
    console.log(`Post ID: ${postId}, Slug: ${TARGET_SLUG}`)
  } finally {
    await client.end()
  }
}

run().catch((err) => {
  console.error('FATAL:', err)
  process.exit(1)
})
