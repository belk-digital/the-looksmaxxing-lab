/**
 * READ-ONLY safety copy and check of the PRODUCT tables, for migrations that only touch products.
 * It reads no customer, order or user data.
 *
 *   npx tsx scripts/subscriptions/products-safety.ts backup            -> writes .local-test/backups/<time>-products/
 *   npx tsx scripts/subscriptions/products-safety.ts verify <folder>   -> every saved row is still there, unchanged
 *                                                                         (a newly added column is the only difference)
 */
import 'dotenv/config'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { Client } from 'pg'

const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))
const sha = (text: string) => crypto.createHash('sha256').update(text).digest('hex')
/** Same rule as the migration, to preview and to check what it ticked. */
const SHOULD_BE_TICKED = `lower("slug") LIKE '%spray%' OR lower("slug") LIKE '%tirzepatide%' OR lower("slug") LIKE '%semaglutide%'`

async function main() {
  const [mode, folder] = process.argv.slice(2)
  const uri = process.env.DATABASE_URI || process.env.DATABASE_URL
  if (!uri) throw new Error('DATABASE_URI is not set')
  const url = new URL(uri)
  const client = new Client({ connectionString: uri, ssl: ['127.0.0.1', 'localhost'].includes(url.hostname) ? false : { rejectUnauthorized: false } })
  await client.connect()
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  const rows = async (sql: string) => (await client.query(sql)).rows
  try {
    const tables: string[] = (
      await rows(`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and (table_name='products' or table_name like 'products\\_%') order by 1`)
    ).map((r) => r.table_name)
    const read = async (t: string) => (await rows(`select row_to_json(x)::text as j from "${t}" x`)).map((r) => r.j as string).sort()

    if (mode === 'backup') {
      const dir = path.join(process.cwd(), '.local-test', 'backups', `${new Date().toISOString().replace(/[:.]/g, '-')}-products`)
      fs.mkdirSync(dir, { recursive: true })
      const manifest: Record<string, { rows: number; sha256: string }> = {}
      for (const t of tables) {
        const lines = await read(t)
        const body = lines.map((l) => l + '\n').join('')
        fs.writeFileSync(path.join(dir, `${t}.jsonl`), body)
        // re-read the file: it must be exactly what the database gave
        if (sha(fs.readFileSync(path.join(dir, `${t}.jsonl`), 'utf8')) !== sha(body)) throw new Error(`file check failed for ${t}`)
        manifest[t] = { rows: lines.length, sha256: sha(body) }
      }
      const columns = await rows(`select table_name, column_name, data_type, column_default from information_schema.columns where table_schema='public' and table_name like 'products%' order by 1, ordinal_position`)
      fs.writeFileSync(path.join(dir, '_manifest.json'), JSON.stringify({ takenAt: new Date().toISOString(), host: url.hostname, tables: manifest, columns }, null, 1))
      console.log('SAVED', Object.entries(manifest).map(([t, m]) => `${t}=${m.rows}`).join(' '))
      console.log('Folder:', dir)
      const preview = await rows(`select slug, status from products where ${SHOULD_BE_TICKED} order by slug`)
      const total = (await rows('select count(*)::int as n from products'))[0].n
      console.log(`\nPREVIEW: ${preview.length} of ${total} products would be ticked "Members only":`)
      console.log('  ' + preview.map((p) => p.slug + (p.status === 'active' ? '' : ` (${p.status})`)).join(', '))
      console.log('  glp-3rta vial stays public:', !preview.some((p) => p.slug === 'glp-3rta'))
    } else if (mode === 'verify') {
      const manifest = JSON.parse(fs.readFileSync(path.join(folder, '_manifest.json'), 'utf8')).tables as Record<string, { rows: number; sha256: string }>
      const problems: string[] = []
      if (stable(Object.keys(manifest)) !== stable(tables)) problems.push('the list of product tables changed')
      for (const [t, info] of Object.entries(manifest)) {
        const body = fs.readFileSync(path.join(folder, `${t}.jsonl`), 'utf8')
        if (sha(body) !== info.sha256) problems.push(`${t}: backup file was altered`)
        const before = body ? body.trimEnd().split('\n').map((l) => JSON.parse(l)) : []
        const keys = before.length ? Object.keys(before[0]) : []
        const after = (await read(t)).map((l) => JSON.parse(l))
        const only = (r: any) => stable(Object.fromEntries(keys.map((k) => [k, r[k]])))
        if (before.length !== after.length) problems.push(`${t}: ${before.length} rows before, ${after.length} now`)
        else if (stable(before.map(only).sort()) !== stable(after.map(only).sort())) problems.push(`${t}: a value changed`)
        else console.log(`  ${t}: ${after.length} rows, every earlier value identical`)
      }
      const wrong = await rows(`select slug, members_only from products where members_only is distinct from coalesce((${SHOULD_BE_TICKED}), false)`)
      if (wrong.length) problems.push(`ticks differ from the old rule for: ${wrong.map((r) => r.slug).join(', ')}`)
      const ticked = (await rows('select count(*)::int as n from products where members_only'))[0].n
      console.log(`  products ticked "Members only": ${ticked}`)
      if (problems.length) throw new Error(problems.join('; '))
      console.log('VERIFIED: nothing lost or changed; only the new column was added.')
    } else {
      throw new Error('use: backup | verify <folder>')
    }
  } finally {
    await client.query('ROLLBACK')
    await client.end()
  }
}

main().catch((e) => {
  console.error('FAILED:', e.message)
  process.exit(1)
})
