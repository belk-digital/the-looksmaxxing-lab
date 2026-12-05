// @ts-nocheck
// SEO Phase 3.3 — seoTitle + seoDescription JSONB Update Script
// Date: 2026-12-05
// Source: claude/SEO-Phase33-Title-Meta-H1-Rewrites-2026-12-05.md
//
// SKIPS:
//   - tesamorelin: GLP-1 legal hold (C2 attorney review pending)
//   - glp-3-rta-sublingual-strips: RESTRICTED_SLUG_FRAGMENTS
//
// NOTES:
//   - seo_title and seo_description are localized JSONB columns: {"en": "value"}
//   - Run from repo root where .env with DATABASE_URL exists:
//       npx ts-node -r tsconfig-paths/register scripts/seo-phase33-update.ts
//   - TB-500, Pinealon, KLOW Blend, Tesa/IPA size placeholders used for TITLES ONLY
//     where sizes were not confirmed at audit time. Owner: replace [X]mg before
//     running if confirmed sizes are known.
//   - All meta descriptions are research-framed RUO content. Approve before running.

import { Client } from 'pg'
import 'dotenv/config'

interface ProductUpdate {
  slug: string
  seoTitle: string
  seoDescription: string
}

// All validated rewrites from Phase 3.3 audit (2026-12-05).
// Group A = titles rewritten (weak/missing). Group B = titles kept, meta added.
// Skip: tesamorelin (GLP-1 hold), glp-3-rta-sublingual-strips (restricted).
const UPDATES: ProductUpdate[] = [
  // ── GROUP A: Title rewrites + meta ───────────────────────────────────────

  // TB-500 — confirm actual vial sizes before running; replace [X]mg if known
  {
    slug: 'tb-500',
    seoTitle: 'TB-500 2mg & 5mg Vial | Longevia Research',
    seoDescription:
      'TB-500 research vial. Synthetic Thymosin Beta-4 analogue studied for tissue remodeling. Available in [X]mg. RUO — for licensed research use only.',
  },

  // Pinealon — confirm actual vial sizes before running
  {
    slug: 'pinealon',
    seoTitle: 'Pinealon 10mg & 20mg Vial | Longevia Research',
    seoDescription:
      'Pinealon research vial. Tripeptide studied for neuroprotective mechanisms in preclinical models. For licensed research use only. Longevia Research.',
  },

  // KLOW Blend — cannot name components; "[X]mg" placeholder if total mg confirmable
  {
    slug: 'klow-blend',
    seoTitle: 'KLOW Blend Vial | Longevia Research',
    seoDescription:
      'KLOW Blend research vial. A proprietary peptide combination available for laboratory research applications. RUO — licensed research use only.',
  },

  // Tesa/IPA — confirm actual vial size before running
  {
    slug: 'tesa-ipa',
    seoTitle: 'Tesa/IPA 10mg Vial | Longevia Research',
    seoDescription:
      'Tesa/IPA research vial. Dual-peptide GH secretagogue blend for preclinical research. RUO — for licensed research use only. Longevia Research.',
  },

  // Reconstitution Solution
  {
    slug: 'reconstitution-solution',
    seoTitle: 'Reconstitution Solution 3ml & 10ml | Longevia Research',
    seoDescription:
      'Bacteriostatic reconstitution solution for research peptide preparation. For licensed research use only. Available in 3ml & 10ml. Longevia Research.',
  },

  // MOTS-C — title improved (descriptor + size)
  {
    slug: 'mots-c',
    seoTitle: 'MOTS-C 10mg Vial | AMPK Activator | Longevia Research',
    seoDescription:
      'MOTS-C research vial. Mitochondrial peptide studied as an AMPK activator in metabolic research. RUO — for licensed research use only. Longevia Research.',
  },

  // ── GROUP B: Titles kept, meta descriptions added ───────────────────────

  {
    slug: 'bpc-157',
    seoTitle: 'BPC-157 5mg & 10mg Vial | Longevia Research',
    seoDescription:
      'BPC-157 5mg & 10mg research vial. Pentadecapeptide studied in gastric and tissue repair research contexts. RUO — for licensed research use only.',
  },

  {
    slug: 'epithalon',
    seoTitle: 'Epithalon 10mg & 50mg Vial | Longevia Research',
    seoDescription:
      'Epithalon 10mg & 50mg vial. Tetrapeptide studied for telomerase and longevity research. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'nad-plus',
    seoTitle: 'NAD⁺ 500mg & 1000mg Vial | Longevia Research',
    seoDescription:
      'NAD⁺ 500mg & 1000mg research vial. Studied for cellular energy and longevity pathways. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'kpv',
    seoTitle: 'KPV 10mg Vial | Longevia Research',
    seoDescription:
      'KPV 10mg research vial. Alpha-MSH derived tripeptide studied for anti-inflammatory signaling. RUO — for licensed research use only. Longevia Research.',
  },

  // AHK-Cu — separate product from GHK-Cu (confirmed Phase 32 audit)
  {
    slug: 'ahk-cu',
    seoTitle: 'AHK-Cu 50mg & 100mg Vial | Longevia Research',
    seoDescription:
      'AHK-Cu 50mg & 100mg research vial. Copper-binding tripeptide studied for extracellular matrix research. RUO — for licensed research use only.',
  },

  {
    slug: 'll-37',
    seoTitle: 'LL-37 1mg Vial | Longevia Research',
    seoDescription:
      'LL-37 1mg research vial. Cathelicidin-derived peptide studied for antimicrobial and immunomodulation research. RUO — for licensed research use only.',
  },

  {
    slug: 'oxytocin',
    seoTitle: 'Oxytocin 10mg Vial | Longevia Research',
    seoDescription:
      'Oxytocin 10mg research vial. Studied for social behavior and autonomic system research. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'lipo-c',
    seoTitle: 'Lipo C 120mg Vial | Longevia Research',
    seoDescription:
      'Lipo-C 120mg research vial. Lipotropic compound blend studied in metabolic pathway research. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'semax-selank',
    seoTitle: 'Semax Selank Blend 10mg/10mg Vial | Longevia Research',
    seoDescription:
      'Semax Selank 10mg/10mg research vial. Neuropeptide blend for anxiolytic and cognitive research. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'glow-blend',
    seoTitle: 'GLOW Blend 70mg Vial | Longevia Research',
    seoDescription:
      'GLOW Blend 70mg research vial — GHK-Cu, BPC-157, and TB-500. Peptide combination for tissue and matrix research. RUO — for licensed research use only.',
  },

  {
    slug: 'melanotan-i',
    seoTitle: 'Melanotan 1 10mg Vial | Longevia Research',
    seoDescription:
      'Melanotan I 10mg research vial. Synthetic alpha-MSH analogue studied for melanogenesis research. RUO — for licensed research use only. Longevia Research.',
  },

  {
    slug: 'kisspeptin',
    seoTitle: 'Kisspeptin 10mg Vial | Longevia Research',
    seoDescription:
      'Kisspeptin 10mg research vial. Neuropeptide studied for HPG axis regulation in reproductive research. RUO — for licensed research use only.',
  },

  {
    slug: 'melanotan-ii',
    seoTitle: 'Melanotan 2 10mg Vial | Longevia Research',
    seoDescription:
      'Melanotan 2 10mg research vial. Synthetic cyclic alpha-MSH analogue studied for melanogenesis and reproductive research. RUO — for licensed research use only.',
  },

  {
    slug: 'sermorelin',
    seoTitle: 'Sermorelin 10mg & 20mg Vial | Longevia Research',
    seoDescription:
      'Sermorelin 10mg & 20mg research vial. GHRH analogue studied for pituitary GH secretion research. RUO — for licensed research use only. Longevia Research.',
  },

  // H Frag — title kept (good); meta added
  {
    slug: 'h-frag',
    seoTitle: 'H Frag 5mg | Longevia Research',
    seoDescription:
      'H Frag 5mg research vial. GH C-terminal fragment studied for lipolytic mechanisms in research. RUO — for licensed research use only. Longevia Research.',
  },

  // DSIP — excellent title kept; meta added
  {
    slug: 'dsip',
    seoTitle: 'DSIP 10mg | Emideltide Research Compound | Longevia Research',
    seoDescription:
      'DSIP 10mg research vial — Emideltide. Studied for sleep-wake cycle and neuroendocrine research. RUO — for licensed research use only. Longevia Research.',
  },

  // 5-Amino-1MQ — excellent title kept; meta added
  {
    slug: '5-amino-1mq',
    seoTitle: '5-Amino-1MQ 50mg | NNMT Inhibitor | Longevia Research',
    seoDescription:
      '5-Amino-1MQ 50mg research vial. NNMT inhibitor studied for NAD⁺ pathway and metabolic research. RUO — for licensed research use only. Longevia Research.',
  },

  // Dihexa — title kept (good); meta added
  {
    slug: 'dihexa-10mg',
    seoTitle: 'Dihexa 10mg | Longevia Research',
    seoDescription:
      'Dihexa 10mg research vial. Angiotensin IV analogue studied for synaptic plasticity and cognitive research. RUO — for licensed research use only.',
  },

  // GHK-Cu — separate product from AHK-Cu (confirmed Phase 32 audit)
  // Title and meta drafted; adjust if CMS title differs
  {
    slug: 'ghk-cu',
    seoTitle: 'GHK-Cu Vial | Longevia Research',
    seoDescription:
      'GHK-Cu research vial. Copper-binding tripeptide studied for wound healing and extracellular matrix research. RUO — for licensed research use only.',
  },

  // SKIP: tesamorelin — GLP-1 legal hold (C2 attorney review pending)
  // SKIP: glp-3-rta-sublingual-strips — RESTRICTED_SLUG_FRAGMENTS
]

async function run() {
  console.log('=== SEO Phase 3.3 — seoTitle + seoDescription Update ===')
  console.log(`Planned updates: ${UPDATES.length} products`)
  console.log('Skipped: tesamorelin (GLP-1 hold), glp-3-rta-sublingual-strips (restricted)')
  console.log('')

  const client = new Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  console.log('✓ Connected to database\n')

  let totalUpdated = 0
  let totalSkipped = 0

  for (const product of UPDATES) {
    const { slug, seoTitle, seoDescription } = product

    // Build JSONB values
    const titleJsonb = JSON.stringify({ en: seoTitle })
    const descJsonb = JSON.stringify({ en: seoDescription })

    const res = await client.query(
      `UPDATE products
       SET seo_title = $1::jsonb,
           seo_description = $2::jsonb,
           updated_at = NOW()
       WHERE slug = $3`,
      [titleJsonb, descJsonb, slug]
    )

    if (res.rowCount === 0) {
      console.warn(`  ⚠ SKIP (not found): ${slug}`)
      totalSkipped++
    } else {
      console.log(`  ✓ ${slug} — ${res.rowCount} row updated`)
      totalUpdated++
    }
  }

  console.log('')
  console.log('=== Summary ===')
  console.log(`  Updated: ${totalUpdated} products`)
  console.log(`  Not found (skipped): ${totalSkipped} products`)
  console.log(`  Skipped (by design): tesamorelin, glp-3-rta-sublingual-strips`)

  await client.end()
  console.log('\n✓ Done. Run "npx payload jobs:run" or trigger ISR revalidation to flush Next.js cache.')
}

run().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})
