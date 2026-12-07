// @ts-nocheck
// SEO Phase 4.1 — W3-4: Internal Link — MOTS-c Article → MOTS-c Product Page
// Date: 2026-12-08

import { Client } from 'pg'
import 'dotenv/config'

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

function findParagraphIndexContaining(rootChildren: any[], searchStr: string): number {
  for (let i = 0; i < rootChildren.length; i++) {
    if (JSON.stringify(rootChildren[i]).includes(searchStr)) return i
  }
  return -1
}

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()

  const TARGET_SLUG = 'mots-c-dosage-reconstitution-research-guide'
  const LINK_URL = '/products/mots-c'
  const IDEMPOTENCY_MARKER = '/products/mots-c'
  // Anchor: insert the new paragraph immediately BEFORE this sentence
  const ANCHOR_TEXT = 'Aliquoting immediately after reconstitution is worth the extra few minutes'

  const res = await client.query(
    `SELECT id, slug, content FROM blog_posts WHERE slug = $1`,
    [TARGET_SLUG]
  )
  if (res.rowCount === 0) {
    console.error(`ERROR: blog post not found — slug: ${TARGET_SLUG}`)
    await client.end()
    process.exit(1)
  }

  const article = res.rows[0]
  const contentStr = JSON.stringify(article.content)

  if (contentStr.includes(IDEMPOTENCY_MARKER)) {
    console.log('Already linked — skipping (idempotent).')
    await client.end()
    return
  }

  const rootChildren = article.content?.root?.children ?? []
  const anchorIdx = findParagraphIndexContaining(rootChildren, ANCHOR_TEXT)
  if (anchorIdx === -1) {
    console.error(`ERROR: anchor paragraph not found — "${ANCHOR_TEXT}"`)
    await client.end()
    process.exit(1)
  }

  // Build: "Longevia's [MOTS-c research vials](/products/mots-c) are available in 10 mg and 40 mg sizes for laboratory use."
  const newParagraph = buildParagraphWithLink(
    "Longevia's ",
    'MOTS-c research vials',
    LINK_URL,
    ' are available in 10 mg and 40 mg sizes for laboratory use.'
  )

  const updatedContent = JSON.parse(JSON.stringify(article.content))
  // Insert BEFORE the anchor paragraph
  updatedContent.root.children.splice(anchorIdx, 0, newParagraph)

  await client.query(
    `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
    [JSON.stringify(updatedContent), article.id]
  )

  console.log(`Done. Inserted link paragraph before index ${anchorIdx} in "${TARGET_SLUG}".`)
  await client.end()
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
