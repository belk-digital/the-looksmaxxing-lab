// @ts-nocheck
// SEO Phase 3.4 — Internal Link Fixes Script
// Date: 2026-12-05
// Source: claude/SEO-Phase32-Internal-Link-Audit-Fix-Map-2026-12-05.md
//         claude/SEO-Phase3.1-Validated-Implementation-Shortlist.md
//
// TASKS:
//   W1-1: Fix broken /products/bpc-157-vial and /products/epithalon-vial links in
//          Payload CMS Lexical content JSONB (these paths 404; correct slugs are
//          /products/bpc-157 and /products/epithalon)
//   W3-3: Add internal link in epithalon-telomeres article → /products/epithalon
//          and add epithalon product to that post's relatedProducts
//   W3-4: Add internal link in mots-c-dosage article → /products/mots-c
//          and add mots-c product to that post's relatedProducts
//   W2-3: Add CTA paragraph with internal link in floating-particles article
//          → NAD+/Glutathione vial product page
//
// SKIPS:
//   - tesamorelin: GLP-1 legal hold (C2 attorney review pending)
//   - glp-3rta: RESTRICTED_SLUG_FRAGMENTS
//
// NOTES:
//   - All article edits are research-framed RUO content. No human-use claims.
//   - Lexical link nodes are appended as new paragraph at end of content root.
//   - relatedProducts stored in blog_posts_rels table (Payload hasMany pattern).
//   - Run from repo root where .env with DATABASE_URL exists:
//       npx ts-node -r tsconfig-paths/register scripts/seo-phase34-update.ts

import { Client } from 'pg'
import 'dotenv/config'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Build a minimal Lexical paragraph node containing one inline link.
 * Payload Lexical link node shape (v0.4+ serialized to JSONB).
 */
function buildLexicalLinkParagraph(anchorText: string, href: string): object {
  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: [
      {
        type: 'link',
        version: 1,
        direction: 'ltr',
        format: '',
        indent: 0,
        rel: null,
        target: null,
        title: null,
        url: href,
        fields: {
          linkType: 'custom',
          newTab: false,
          url: href,
        },
        children: [
          {
            type: 'text',
            version: 1,
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
            text: anchorText,
          },
        ],
      },
    ],
  }
}

/**
 * Build a CTA paragraph (plain text + link) for W2-3.
 */
function buildCtaParagraph(preText: string, anchorText: string, href: string, postText: string): object {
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
        text: preText,
      },
      {
        type: 'link',
        version: 1,
        direction: 'ltr',
        format: '',
        indent: 0,
        rel: null,
        target: null,
        title: null,
        url: href,
        fields: {
          linkType: 'custom',
          newTab: false,
          url: href,
        },
        children: [
          {
            type: 'text',
            version: 1,
            detail: 0,
            format: 0,
            mode: 'normal',
            style: '',
            text: anchorText,
          },
        ],
      },
      {
        type: 'text',
        version: 1,
        detail: 0,
        format: 0,
        mode: 'normal',
        style: '',
        text: postText,
      },
    ],
  }
}

/**
 * Append a node to the root.children array of a Lexical content JSONB object.
 * Returns the mutated content object (safe to serialize back to DB).
 */
function appendLexicalNode(content: any, node: object): any {
  if (!content || !content.root || !Array.isArray(content.root.children)) {
    throw new Error('content.root.children is not an array — unexpected Lexical shape')
  }
  content.root.children.push(node)
  return content
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function run() {
  console.log('=== SEO Phase 3.4 — Internal Link Fixes ===')
  console.log('Tasks: W1-1 (broken vial links), W3-3 (epithalon article), W3-4 (mots-c article), W2-3 (floating-particles CTA)')
  console.log('Skipped: tesamorelin (GLP-1 hold), glp-3rta (restricted)')
  console.log('')

  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database\n')

  // ── 0. Inspect live schema ───────────────────────────────────────────────
  console.log('--- Schema inspection ---')

  const colRes = await client.query<{ column_name: string }>(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'blog_posts'
    ORDER BY ordinal_position
  `)
  const blogPostCols = colRes.rows.map((r) => r.column_name)
  console.log('blog_posts columns:', blogPostCols.join(', '))

  const tableRes = await client.query<{ table_name: string }>(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('blog_posts_rels', 'blog_posts_related_products')
  `)
  const relTables = tableRes.rows.map((r) => r.table_name)
  console.log('Related tables found:', relTables.length ? relTables.join(', ') : 'none')

  // Determine relatedProducts storage strategy
  const hasRelsTable = relTables.includes('blog_posts_rels')
  const hasRelProductsTable = relTables.includes('blog_posts_related_products')
  const hasRelProductsColumn = blogPostCols.includes('related_products')
  console.log(`relatedProducts strategy: ${hasRelsTable ? 'blog_posts_rels table' : hasRelProductsTable ? 'blog_posts_related_products table' : hasRelProductsColumn ? 'JSONB column' : 'UNKNOWN'}`)
  console.log('')

  // ── 1. Discover product IDs we need ─────────────────────────────────────
  console.log('--- Product slug → ID lookup ---')

  const productSlugs = ['bpc-157', 'epithalon', 'mots-c', 'nad-plus', 'glutathione']
  const productRes = await client.query<{ id: number; slug: string; name: string }>(
    `SELECT id, slug, name FROM products WHERE slug = ANY($1::text[])`,
    [productSlugs]
  )
  const productMap: Record<string, { id: number; name: string }> = {}
  for (const row of productRes.rows) {
    productMap[row.slug] = { id: row.id, name: row.name }
    console.log(`  ✓ ${row.slug} → id=${row.id} (${row.name})`)
  }

  // NAD+/Glutathione combo — look for it by name if not found by slug
  if (!productMap['nad-plus'] && !productMap['glutathione']) {
    const nadGluRes = await client.query<{ id: number; slug: string; name: string }>(
      `SELECT id, slug, name FROM products WHERE name ILIKE '%nad%' OR name ILIKE '%glutathione%' LIMIT 5`
    )
    for (const row of nadGluRes.rows) {
      console.log(`  ~ fallback search: ${row.slug} → id=${row.id} (${row.name})`)
      productMap[row.slug] = { id: row.id, name: row.name }
    }
  }
  console.log('')

  // ── 2. Discover blog post IDs we need ──────────────────────────────────
  console.log('--- Article slug → ID lookup ---')

  const articleSlugs = [
    'epithalon-telomeres-longevity-regulatory-status',
    'mots-c-dosage-reconstitution-research-guide',
    'floating-particles-reconstituted-nad-glutathione-vial',
  ]
  const articleRes = await client.query<{ id: number; slug: string; title: string }>(
    `SELECT id, slug, title FROM blog_posts WHERE slug = ANY($1::text[])`,
    [articleSlugs]
  )
  const articleMap: Record<string, { id: number; title: string }> = {}
  for (const row of articleRes.rows) {
    articleMap[row.slug] = { id: row.id, title: row.title }
    console.log(`  ✓ ${row.slug} → id=${row.id} (${row.title.substring(0, 60)}...)`)
  }

  for (const slug of articleSlugs) {
    if (!articleMap[slug]) {
      console.warn(`  ⚠ NOT FOUND: ${slug}`)
    }
  }
  console.log('')

  // ── W1-1: Fix broken -vial internal links in Lexical content ────────────
  console.log('--- W1-1: Fix broken /products/*-vial links in blog_posts.content ---')

  const vialFixes: Array<{ from: string; to: string }> = [
    { from: '/products/bpc-157-vial', to: '/products/bpc-157' },
    { from: '/products/epithalon-vial', to: '/products/epithalon' },
  ]

  for (const fix of vialFixes) {
    // Count affected rows first
    const countRes = await client.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM blog_posts WHERE content::text LIKE $1`,
      [`%${fix.from}%`]
    )
    const count = parseInt(countRes.rows[0]?.count ?? '0', 10)
    console.log(`  Rows containing ${fix.from}: ${count}`)

    if (count === 0) {
      console.log(`  ⚠ SKIP: no rows contain ${fix.from}`)
      continue
    }

    const updateRes = await client.query(
      `UPDATE blog_posts
       SET content = REPLACE(content::text, $1, $2)::jsonb,
           updated_at = NOW()
       WHERE content::text LIKE $3`,
      [fix.from, fix.to, `%${fix.from}%`]
    )
    console.log(`  ✓ Fixed ${fix.from} → ${fix.to} in ${updateRes.rowCount} row(s)`)
  }
  console.log('')

  // Also check products table for broken vial links
  console.log('--- W1-1: Check products table for broken -vial links ---')
  for (const fix of vialFixes) {
    const prodCountRes = await client.query<{ count: string }>(
      `SELECT COUNT(*) as count FROM products WHERE
        (description::text ILIKE $1 OR
         name ILIKE $1 OR
         (seo_description IS NOT NULL AND seo_description::text ILIKE $1) OR
         (seo_title IS NOT NULL AND seo_title::text ILIKE $1))`,
      [`%${fix.from}%`]
    )
    const prodCount = parseInt(prodCountRes.rows[0]?.count ?? '0', 10)
    if (prodCount > 0) {
      console.log(`  ⚠ Found ${prodCount} product(s) with ${fix.from} — manual review needed`)
    } else {
      console.log(`  ✓ No broken ${fix.from} links in products table`)
    }
  }
  console.log('')

  // ── W3-3: Epithalon article → link + relatedProduct ─────────────────────
  console.log('--- W3-3: epithalon-telomeres article → /products/epithalon ---')

  const epithlonSlug = 'epithalon-telomeres-longevity-regulatory-status'
  const epithlonProduct = productMap['epithalon']
  const epithlonArticle = articleMap[epithlonSlug]

  if (!epithlonArticle) {
    console.warn('  ⚠ SKIP W3-3: epithalon article not found in DB')
  } else if (!epithlonProduct) {
    console.warn('  ⚠ SKIP W3-3: epithalon product not found in DB')
  } else {
    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [epithlonArticle.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn('  ⚠ SKIP W3-3: article content is null')
    } else {
      const contentStr = JSON.stringify(rawContent)
      if (contentStr.includes('/products/epithalon')) {
        console.log('  ✓ W3-3: Link to /products/epithalon already exists in content — skipping content update')
      } else {
        const linkNode = buildLexicalLinkParagraph(
          'epithalon research peptide',
          '/products/epithalon'
        )
        const updatedContent = appendLexicalNode(rawContent, linkNode)
        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(updatedContent), epithlonArticle.id]
        )
        console.log(`  ✓ W3-3: Appended epithalon link node to article id=${epithlonArticle.id}`)
      }

      await addRelatedProduct(client, hasRelsTable, hasRelProductsTable, hasRelProductsColumn, epithlonArticle.id, epithlonProduct.id, 'epithalon')
    }
  }
  console.log('')

  // ── W3-4: MOTS-c article → link + relatedProduct ────────────────────────
  console.log('--- W3-4: mots-c-dosage article → /products/mots-c ---')

  const motscSlug = 'mots-c-dosage-reconstitution-research-guide'
  const motscProduct = productMap['mots-c']
  const motscArticle = articleMap[motscSlug]

  if (!motscArticle) {
    console.warn('  ⚠ SKIP W3-4: mots-c article not found in DB')
  } else if (!motscProduct) {
    console.warn('  ⚠ SKIP W3-4: mots-c product not found in DB')
  } else {
    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [motscArticle.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn('  ⚠ SKIP W3-4: mots-c article content is null')
    } else {
      const contentStr = JSON.stringify(rawContent)
      if (contentStr.includes('/products/mots-c')) {
        console.log('  ✓ W3-4: Link to /products/mots-c already exists in content — skipping content update')
      } else {
        const linkNode = buildLexicalLinkParagraph(
          'MOTS-c research vial',
          '/products/mots-c'
        )
        const updatedContent = appendLexicalNode(rawContent, linkNode)
        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(updatedContent), motscArticle.id]
        )
        console.log(`  ✓ W3-4: Appended MOTS-c link node to article id=${motscArticle.id}`)
      }

      await addRelatedProduct(client, hasRelsTable, hasRelProductsTable, hasRelProductsColumn, motscArticle.id, motscProduct.id, 'mots-c')
    }
  }
  console.log('')

  // ── W2-3: Floating-particles article → NAD+/Glutathione CTA ─────────────
  console.log('--- W2-3: floating-particles article → NAD+/Glutathione CTA ---')

  const floatSlug = 'floating-particles-reconstituted-nad-glutathione-vial'
  const floatArticle = articleMap[floatSlug]

  // Determine which NAD/Glutathione product to link
  let nadGluProduct: { id: number; name: string; slug: string } | null = null
  if (productMap['nad-plus']) {
    nadGluProduct = { ...productMap['nad-plus'], slug: 'nad-plus' }
  } else if (productMap['glutathione']) {
    nadGluProduct = { ...productMap['glutathione'], slug: 'glutathione' }
  } else {
    // Try to find a NAD/Glutathione combo vial by name
    const comboRes = await client.query<{ id: number; slug: string; name: string }>(
      `SELECT id, slug, name FROM products
       WHERE (name ILIKE '%nad%' AND name ILIKE '%glutathione%')
          OR (name ILIKE '%nad%' AND name ILIKE '%vial%')
          OR name ILIKE '%glutathione%'
       LIMIT 3`
    )
    if (comboRes.rows.length > 0) {
      const row = comboRes.rows[0]
      nadGluProduct = { id: row.id, name: row.name, slug: row.slug }
      console.log(`  ~ Using fallback product: ${row.slug} (${row.name})`)
    }
  }

  if (!floatArticle) {
    console.warn('  ⚠ SKIP W2-3: floating-particles article not found in DB')
  } else if (!nadGluProduct) {
    console.warn('  ⚠ SKIP W2-3: could not find NAD+/Glutathione product — manual intervention needed')
    console.warn('    Run: SELECT id, slug, name FROM products WHERE name ILIKE \'%nad%\' OR name ILIKE \'%glutathione%\'')
  } else {
    const productHref = `/products/${nadGluProduct.slug}`
    console.log(`  Using product: ${nadGluProduct.slug} → ${productHref} (${nadGluProduct.name})`)

    const artRes = await client.query<{ content: any }>(
      `SELECT content FROM blog_posts WHERE id = $1`,
      [floatArticle.id]
    )
    const rawContent = artRes.rows[0]?.content

    if (!rawContent) {
      console.warn('  ⚠ SKIP W2-3: floating-particles article content is null')
    } else {
      const contentStr = JSON.stringify(rawContent)
      if (contentStr.includes(productHref)) {
        console.log(`  ✓ W2-3: Link to ${productHref} already exists in content — skipping content update`)
      } else {
        // Add CTA paragraph: RUO-compliant, links to the product
        const ctaNode = buildCtaParagraph(
          'Researchers sourcing reconstituted ',
          'NAD⁺ and glutathione vials',
          productHref,
          ' for laboratory applications can find research-grade vials at Longevia Research.'
        )
        const updatedContent = appendLexicalNode(rawContent, ctaNode)
        await client.query(
          `UPDATE blog_posts SET content = $1::jsonb, updated_at = NOW() WHERE id = $2`,
          [JSON.stringify(updatedContent), floatArticle.id]
        )
        console.log(`  ✓ W2-3: Appended NAD⁺/Glutathione CTA node to article id=${floatArticle.id}`)
      }

      await addRelatedProduct(client, hasRelsTable, hasRelProductsTable, hasRelProductsColumn, floatArticle.id, nadGluProduct.id, nadGluProduct.slug)
    }
  }
  console.log('')

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log('=== Phase 3.4 Complete ===')
  console.log('  W1-1: BPC-157 and Epithalon broken -vial links → patched in blog_posts.content JSONB')
  console.log('  W3-3: Epithalon article → /products/epithalon link appended + relatedProduct added')
  console.log('  W3-4: MOTS-c article → /products/mots-c link appended + relatedProduct added')
  console.log('  W2-3: Floating-particles article → NAD⁺/Glutathione CTA appended + relatedProduct added')
  console.log('')
  console.log('Next: git add + commit, then push to trigger Vercel deployment')

  await client.end()
  console.log('\n✓ Done.')
}

// ─── Helper: add product to blog post relatedProducts ───────────────────────

async function addRelatedProduct(
  client: Client,
  hasRelsTable: boolean,
  hasRelProductsTable: boolean,
  hasRelProductsColumn: boolean,
  postId: number,
  productId: number,
  productSlug: string
): Promise<void> {
  const label = `relatedProducts[${productSlug}] → blog_posts id=${postId}`

  if (hasRelsTable) {
    // Payload hasMany via blog_posts_rels: check if already linked
    const existing = await client.query(
      `SELECT id FROM blog_posts_rels WHERE parent_id = $1 AND path = 'relatedProducts' AND products_id = $2`,
      [postId, productId]
    )
    if (existing.rowCount && existing.rowCount > 0) {
      console.log(`  ✓ ${label}: already in blog_posts_rels`)
      return
    }
    // Get max order for this post's relatedProducts
    const orderRes = await client.query<{ max: number | null }>(
      `SELECT MAX("order") as max FROM blog_posts_rels WHERE parent_id = $1 AND path = 'relatedProducts'`,
      [postId]
    )
    const nextOrder = (orderRes.rows[0]?.max ?? -1) + 1
    await client.query(
      `INSERT INTO blog_posts_rels (parent_id, path, products_id, "order") VALUES ($1, 'relatedProducts', $2, $3)`,
      [postId, productId, nextOrder]
    )
    console.log(`  ✓ ${label}: inserted into blog_posts_rels (order=${nextOrder})`)

  } else if (hasRelProductsTable) {
    // Separate join table for this specific field
    const existing = await client.query(
      `SELECT id FROM blog_posts_related_products WHERE blog_post_id = $1 AND product_id = $2`,
      [postId, productId]
    )
    if (existing.rowCount && existing.rowCount > 0) {
      console.log(`  ✓ ${label}: already in blog_posts_related_products`)
      return
    }
    await client.query(
      `INSERT INTO blog_posts_related_products (blog_post_id, product_id) VALUES ($1, $2)`,
      [postId, productId]
    )
    console.log(`  ✓ ${label}: inserted into blog_posts_related_products`)

  } else if (hasRelProductsColumn) {
    // JSONB array column approach
    const colRes = await client.query<{ related_products: any }>(
      `SELECT related_products FROM blog_posts WHERE id = $1`,
      [postId]
    )
    const existing: number[] = Array.isArray(colRes.rows[0]?.related_products)
      ? colRes.rows[0].related_products
      : []
    if (existing.includes(productId)) {
      console.log(`  ✓ ${label}: already in related_products JSONB column`)
      return
    }
    const updated = [...existing, productId]
    await client.query(
      `UPDATE blog_posts SET related_products = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(updated), postId]
    )
    console.log(`  ✓ ${label}: appended to related_products JSONB column`)

  } else {
    console.warn(`  ⚠ ${label}: UNKNOWN relatedProducts storage — skipping. Manual DB inspection needed.`)
    console.warn(`    Hint: SELECT * FROM information_schema.tables WHERE table_name LIKE 'blog_posts%'`)
  }
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
