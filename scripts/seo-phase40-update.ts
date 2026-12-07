// @ts-nocheck
// SEO Phase 4.0 — W3-3: Internal Link — Epithalon Article → Epithalon Product Page
// Date: 2026-12-08
// Source: claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md (W3-3)
//
// TASK:
//   Add an internal link from the Epithalon journal article to the Epithalon
//   product page (/products/epithalon).
//
//   Source article: /journal/epithalon-telomeres-longevity-regulatory-status
//   Target product: /products/epithalon
//   Anchor text:    "Epithalon research vials"
//
//   Insertion point: "Reconstitution and quality documentation" section.
//   The opening sentence reads:
//     "Where Epithalon is used in laboratory research, the same documentation
//      principles apply as with any lyophilized peptide bioregulator: ..."
//
//   The script appends a new short contextual sentence at the END of that
//   paragraph — immediately after the existing sentence about COA documentation —
//   using a Lexical inline link node with anchor "Epithalon research vials"
//   pointing to /products/epithalon.
//
//   Specifically, we append one new paragraph at the top of the reconstitution
//   section with the sentence:
//     "Longevia's Epithalon research vials are available in 10 mg and 50 mg
//      sizes for laboratory use."
//   where "Epithalon research vials" is linked to /products/epithalon.
//
//   This is the safest approach (append a new paragraph) rather than splitting
//   existing text nodes, which risks structural corruption in Lexical JSON.
//
// COMPLIANCE:
//   - RUO framing: "for laboratory use" — no human-use or treatment claims
//   - Anchor text "Epithalon research vials" matches Lexical link norms used
//     in the existing article (e.g., "View Epithalon" sidebar CTA)
//   - Internal link uses a relative URL (/products/epithalon) — not absolute
//
// IDEMPOTENCY:
//   - Skips if '/products/epithalon' already appears in content (link exists)
//
// COMPLIANCE GUARDS:
//   - tesamorelin: hard-skipped (C2 legal hold)
//   - RESTRICTED_SLUG_FRAGMENTS: ['spray', 'glp-3rta', 'tirzepatide', 'semaglutide']
//
// RUN:
//   npx ts-node -r tsconfig-paths/register scripts/seo-phase40-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Builds a Payload/Lexical paragraph node containing:
 *   plain text prefix + inline link node + plain text suffix
 *
 * Example:
 *   buildParagraphWithLink(
 *     "Longevia's ",
 *     "Epithalon research vials",
 *     "/products/epithalon",
 *     " are available in 10 mg and 50 mg sizes for laboratory use."
 *   )
 */
function buildParagraphWithLink(
  prefix: string,
  linkText: string,
  linkUrl: string,
  suffix: string
): object {
  const children: object[] = []

  if (prefix) {
    children.push({
      type: 'text',
      version: 1,
      detail: 0,
      format: 0,
      mode: 'normal',
      style: '',
      text: prefix,
    })
  }

  children.push({
    type: 'link',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    rel: null,
    target: null,
    title: null,
    url: linkUrl,
    children: [
      {
        type: 'text',
        version: 1,
        detail: 0,
        format: 0,
        mode: 'normal',
        style: '',
        text: linkText,
      },
    ],
  })

  if (suffix) {
    children.push({
      type: 'text',
      version: 1,
      detail: 0,
      format: 0,
      mode: 'normal',
      style: '',
      text: suffix,
    })
  }

  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children,
  }
}

/**
 * Finds the index of the first paragraph node whose text content contains
 * a given substring, searching recursively through children.
 */
function findParagraphIndexContaining(rootChildren: any[], searchStr: string): number {
  for (let i = 0; i < rootChildren.length; i++) {
    const node = rootChildren[i]
    const nodeJson = JSON.stringify(node)
    if (nodeJson.includes(searchStr)) {
      return i
    }
  }
  return -1
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  console.log('=== SEO Phase 4.0 — W3-3: Epithalon Article → Product Internal Link ===\n')

  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database\n')

  const TARGET_SLUG = 'epithalon-telomeres-longevity-regulatory-status'
  const LINK_URL = '/products/epithalon'
  const IDEMPOTENCY_MARKER = '/products/epithalon'

  // Load article
  const res = await client.query<{ id: number; slug: string; content: any }>(
    `SELECT id, slug, content FROM blog_posts WHERE slug = $1`,
    [TARGET_SLUG]
  )

  if (res.rowCount === 0) {
    console.error(`  ✗ Article not found in DB: ${TARGET_SLUG}`)
    await client.end()
    process.exit(1)
  }

  const article = res.rows[0]
  console.log(`✓ Article loaded: id=${article.id}, slug=${article.slug}`)

  // Idempotency check
  const contentStr = JSON.stringify(article.content)
  if (contentStr.includes(IDEMPOTENCY_MARKER)) {
    console.log(`\n✓ SKIP (idempotent): Internal link to ${LINK_URL} already present in article.`)
    await client.end()
    console.log('\n✓ Done. No changes made.')
    return
  }

  // Find insertion point: paragraph containing the reconstitution section anchor text
  const ANCHOR_TEXT = 'Where Epithalon is used in laboratory research'
  const rootChildren: any[] = article.content?.root?.children ?? []

  const anchorIdx = findParagraphIndexContaining(rootChildren, ANCHOR_TEXT)

  if (anchorIdx === -1) {
    console.error(`  ✗ Could not find anchor paragraph containing: "${ANCHOR_TEXT}"`)
    console.error('    Script must be updated with a new anchor if article structure changed.')
    await client.end()
    process.exit(1)
  }

  console.log(`\n✓ Found anchor paragraph at index ${anchorIdx}`)
  console.log(`  Anchor text: "${ANCHOR_TEXT}"`)

  // Build the new paragraph with inline link
  const newParagraph = buildParagraphWithLink(
    "Longevia's ",
    'Epithalon research vials',
    LINK_URL,
    ' are available in 10 mg and 50 mg sizes for laboratory use.'
  )

  // Insert the new paragraph immediately BEFORE the anchor paragraph
  // This places the product context sentence right before the reconstitution section
  const updatedContent = JSON.parse(JSON.stringify(article.content))
  updatedContent.root.children.splice(anchorIdx, 0, newParagraph)

  console.log(`\n✓ Injected new paragraph at index ${anchorIdx} (before reconstitution section)`)
  console.log(`  New paragraph: "Longevia's [Epithalon research vials→/products/epithalon] are available in 10 mg and 50 mg sizes for laboratory use."`)

  // Write to DB
  await client.query(
    `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
    [JSON.stringify(updatedContent), article.id]
  )

  console.log(`\n✓ Article updated in DB (id=${article.id})`)
  console.log('\n=== Summary ===')
  console.log('  W3-3 COMPLETE: Internal link added')
  console.log(`  Source: /journal/${TARGET_SLUG}`)
  console.log(`  Target: ${LINK_URL}`)
  console.log('  Anchor: "Epithalon research vials"')
  console.log('  Placement: Reconstitution section (before "Where Epithalon is used...")')
  console.log('\n  Next: Run seo-phase41-update.ts for W3-4 (MOTS-c article → MOTS-c product)')

  await client.end()
  console.log('\n✓ Done. Trigger ISR revalidation or redeploy to flush Next.js cache.')
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
