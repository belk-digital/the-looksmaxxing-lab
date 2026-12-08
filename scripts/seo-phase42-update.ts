// @ts-nocheck
// SEO Phase 4.2 — W3-5: Content Update — MOTS-c Article Regulatory Section
// Adds HHS October 2026 interim enforcement discretion policy paragraph
// to the "Regulatory Status: What FDA Has Published" section.
// Target: /journal/mots-c-dosage-reconstitution-research-guide
//
// Strategy:
//   1. Find the NOTE paragraph containing the idempotency marker text
//      "This article does not report the committee's vote outcome"
//   2. If the HHS October 2026 idempotency marker already exists, skip (already done)
//   3. Insert a new paragraph immediately AFTER the NOTE paragraph
//
// The new paragraph is strictly factual RUO content. It describes:
//   - HHS interim enforcement discretion announced October 28, 2026
//   - Six covered peptides including MOTS-c (injectable form only)
//   - 503A pharmacy/licensed physician framing
//   - Explicitly NOT FDA approval, NOT Bulks List addition
//   - Interim: pending formal rulemaking, revocable
//   - WADA 2026: MOTS-c remains prohibited at all times
//   - Practical RUO position unchanged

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
    const TARGET_SLUG = 'mots-c-dosage-reconstitution-research-guide'

    // Idempotency: a unique string from the new content that cannot appear
    // in the original article. If present, we have already run this update.
    const IDEMPOTENCY_MARKER =
      'HHS announced an interim enforcement discretion policy'

    // Anchor: text that uniquely identifies the regulatory disclaimer paragraph
    // written by phase 35 — we insert AFTER this paragraph.
    const ANCHOR_TEXT =
      'MOTS-c is sold by Longevia Research for research use only'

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

    const rootChildren: any[] = doc?.root?.children ?? []

    // ── 2. Idempotency check ──────────────────────────────────────────────
    const alreadyDone = JSON.stringify(doc).includes(IDEMPOTENCY_MARKER)
    if (alreadyDone) {
      console.log(
        'SKIP: HHS October 2026 policy paragraph already present. No changes made.'
      )
      await client.end()
      return
    }

    // ── 3. Find anchor paragraph index ───────────────────────────────────
    let anchorIdx = -1
    for (let i = 0; i < rootChildren.length; i++) {
      if (JSON.stringify(rootChildren[i]).includes(ANCHOR_TEXT)) {
        anchorIdx = i
        break
      }
    }

    if (anchorIdx === -1) {
      console.error(
        `ERROR: Anchor paragraph not found. ` +
          `Searched for: "${ANCHOR_TEXT}"`
      )
      process.exit(1)
    }

    console.log(
      `Found anchor paragraph at index ${anchorIdx}. ` +
        `Will insert new paragraph at index ${anchorIdx + 1}.`
    )

    // ── 4. Build the new paragraph ────────────────────────────────────────
    //
    // The paragraph covers the HHS October 28, 2026 interim enforcement
    // discretion policy accurately:
    //   - Policy announced Oct 28, 2026 (Federal Register)
    //   - Six peptides: BPC-157, Epitalon, KPV, MOTS-c, Semax, TB-500
    //   - MOTS-c: injectable (subcutaneous) form only
    //   - 503A: state-licensed pharmacies, federal facilities, licensed physicians
    //   - NOT FDA drug approval; NOT addition to 503A Bulks List
    //   - Interim: HHS will not pursue enforcement while formal rulemaking proceeds
    //   - Revocable if safety/quality concerns emerge
    //   - WADA 2026 Prohibited List: MOTS-c prohibited at all times
    //   - Practical RUO position: unchanged — not for human consumption
    //
    // All claims are strictly factual. No efficacy claims. No human-use framing.

    const newParagraphText =
      'HHS announced an interim enforcement discretion policy on October 28, 2026, ' +
      'covering six peptides — BPC-157, Epitalon, KPV, MOTS-c, Semax, and TB-500 ' +
      '— for compounding under section 503A of the Federal Food, Drug, and Cosmetic Act. ' +
      'The policy states that HHS will exercise enforcement discretion and will not ' +
      'pursue enforcement action against state-licensed 503A pharmacies, federal ' +
      'facilities, or licensed physicians who compound preparations containing these ' +
      'substances while FDA conducts formal rulemaking on their 503A Bulks List status. ' +
      'For MOTS-c specifically, the policy covers the injectable (subcutaneous) form only. ' +
      'This is an interim policy and is not FDA drug approval; it does not add MOTS-c to the ' +
      '503A Bulks List; and it does not authorise unregulated, over-the-counter, or ' +
      'research-use-only supply. The policy is revocable if safety or quality concerns arise, ' +
      'and it applies only while formal rulemaking remains pending. ' +
      'Separately, the World Anti-Doping Agency 2026 Prohibited List continues to prohibit ' +
      'MOTS-c at all times, in and out of competition. ' +
      'The practical position for a research context remains what it has always been: ' +
      'MOTS-c supplied for research use only is intended for laboratory research, is not for ' +
      'human consumption, and the regulatory question is answered only by the current ' +
      'published records of FDA and HHS, not by this or any other third-party summary.'

    const newParagraph = makeParagraph([makeTextNode(newParagraphText)])

    // ── 5. Splice into rootChildren AFTER anchor ──────────────────────────
    rootChildren.splice(anchorIdx + 1, 0, newParagraph)
    console.log(`Inserted new paragraph at index ${anchorIdx + 1}.`)

    // ── 6. Write back ─────────────────────────────────────────────────────
    const updatedContent = JSON.stringify(doc)

    await client.query(
      `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [updatedContent, postId]
    )

    console.log(
      `SUCCESS: Updated blog_post id=${postId} slug="${TARGET_SLUG}". ` +
        `HHS October 2026 policy paragraph inserted at index ${anchorIdx + 1}.`
    )
  } catch (err) {
    console.error('UNEXPECTED ERROR:', err)
    process.exit(1)
  } finally {
    await client.end()
  }
}

run()
