import { readdir } from 'node:fs/promises'
import { sql } from '../src/db'

const dir = new URL('../migrations/', import.meta.url)

await sql`create table if not exists schema_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
)`

const appliedRows: { name: string }[] = await sql`select name from schema_migrations`
const applied = new Set(appliedRows.map((r) => r.name))
const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()

for (const file of files) {
  if (applied.has(file)) continue
  const text = await Bun.file(new URL(file, dir)).text()
  await sql.begin(async (tx) => {
    await tx.unsafe(text).simple()
    await tx`insert into schema_migrations (name) values (${file})`
  })
  console.log('applied', file)
}

console.log('migrations up to date')
await sql.close()
