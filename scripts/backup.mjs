#!/usr/bin/env node
/**
 * Automated Postgres backup for self-hosted / Supabase Postgres.
 * Requires pg_dump on PATH and DATABASE_URL in the environment (never commit it).
 * Usage: DATABASE_URL=postgres://... node scripts/backup.mjs [outputDir]
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.DATABASE_URL
if (!url) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: 'DATABASE_URL is required' }))
  process.exit(1)
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: 'Invalid DATABASE_URL' }))
  process.exit(1)
}

const dir = process.argv[2] || join(process.cwd(), 'backups')
mkdirSync(dir, { recursive: true })
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const file = join(dir, `attendex-${stamp}.dump`)

try {
  execFileSync('pg_dump', ['--no-owner', '--no-acl', '--format=custom', `--file=${file}`, url], { stdio: 'pipe' })
  const size = statSync(file).size
  if (size < 100) throw new Error('Backup file suspiciously small')
  // Retention: keep last 14 backups
  const dumps = readdirSync(dir).filter((f) => f.startsWith('attendex-') && f.endsWith('.dump')).sort()
  for (const old of dumps.slice(0, -14)) unlinkSync(join(dir, old))
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'info', msg: 'backup_complete', file, bytes: size }))
} catch (err) {
  console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'error', msg: 'backup_failed', error: err.message }))
  process.exit(1)
}
