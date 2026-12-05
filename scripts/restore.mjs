// Restores a Life OS JSON export (made by «Ещё» → «Экспорт», src/data/export.ts, format 1)
// into an EMPTY Supabase project. Guide: docs/RECOVERY.md, section 6.
//
//   npm run db:restore -- <export.json> [--dry-run]
//
// Environment:
//   VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY   target project (missing ones are read from .env.local)
//   RESTORE_EMAIL, RESTORE_PASSWORD                    the app user, created in the dashboard beforehand
//
// Signs in as that user with the publishable key, exactly like the app: RLS applies and every
// user_id is filled by the column default auth.uid(). No service-role key is used or accepted.
// Rows keep their ids from the file. On any error everything written so far is deleted again.

import { existsSync, readFileSync } from 'node:fs'
import process from 'node:process'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'

/**
 * Every exported table in foreign-key order: a table comes after the tables it references.
 * `parent` names a self-reference, rows are then inserted parents first.
 * Keep in sync with EXPORT_TABLES in src/data/export.ts (push_subscriptions and push_deliveries are
 * not exported on purpose).
 */
const TABLES = [
  { name: 'user_settings' },
  { name: 'projects', parent: 'parent_id' },
  { name: 'sections' },
  { name: 'labels' },
  { name: 'saved_filters' },
  { name: 'tasks', parent: 'parent_task_id' },
  { name: 'task_labels' },
  { name: 'task_completions' },
  { name: 'reminders' },
  { name: 'habits' },
  { name: 'habit_logs' },
  { name: 'monthly_goals' },
  { name: 'goal_criteria' },
  { name: 'annual_goals' },
  { name: 'month_plans' },
  { name: 'accounts' },
  { name: 'categories', parent: 'parent_id' },
  { name: 'tags' },
  { name: 'transactions' },
  { name: 'transaction_tags' },
  { name: 'recurring_payments' },
  { name: 'events' },
]

/**
 * Rows the trigger on_auth_user_created (private.seed_user_defaults) creates for a new user:
 * the settings row, the Inbox project, 6 labels, 9 categories. The file carries the user's own
 * versions of them, so the seeded ones are deleted (or, for settings, overwritten) before inserting.
 */
const SEEDED = { projects: 1, labels: 6, categories: 9 }

const BATCH = 500

class RestoreError extends Error {}

function fail(message) {
  throw new RestoreError(message)
}

// ---------- input ----------

function parseArgs(argv) {
  const files = argv.filter((a) => !a.startsWith('--'))
  const flags = argv.filter((a) => a.startsWith('--'))
  const unknown = flags.filter((f) => f !== '--dry-run')
  if (unknown.length) fail(`Unknown option: ${unknown.join(' ')}. Allowed: --dry-run`)
  if (files.length !== 1) fail('Usage: npm run db:restore -- <export.json> [--dry-run]')
  return { file: files[0], dryRun: flags.includes('--dry-run') }
}

function readEnv() {
  if (existsSync('.env.local')) {
    // Fill only what the shell did not set, so an explicit target always wins over .env.local.
    const local = parseEnv(readFileSync('.env.local', 'utf8'))
    for (const [key, value] of Object.entries(local)) process.env[key] ??= value
  }
  const env = {
    url: process.env.VITE_SUPABASE_URL,
    key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    email: process.env.RESTORE_EMAIL,
    password: process.env.RESTORE_PASSWORD,
  }
  const missing = Object.entries({
    VITE_SUPABASE_URL: env.url,
    VITE_SUPABASE_PUBLISHABLE_KEY: env.key,
    RESTORE_EMAIL: env.email,
    RESTORE_PASSWORD: env.password,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name)
  if (missing.length) fail(`Missing environment variables: ${missing.join(', ')}`)
  if (/service_role|sb_secret_/.test(env.key) || jwtRole(env.key) === 'service_role') {
    fail(
      'VITE_SUPABASE_PUBLISHABLE_KEY looks like a service-role / secret key. Use the publishable key.',
    )
  }
  return env
}

function jwtRole(key) {
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role
  } catch {
    return undefined
  }
}

/** Reads and validates the export file. Returns rows per known table (missing tables = empty). */
function readExport(path) {
  if (!existsSync(path)) fail(`File not found: ${path}`)
  let data
  try {
    data = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    fail(`${path} is not valid JSON: ${e.message}`)
  }
  if (data?.app !== 'life-os' || data?.format !== 1) {
    fail(`${path} is not a Life OS export (expected "app": "life-os", "format": 1).`)
  }
  if (typeof data.tables !== 'object' || typeof data.counts !== 'object') {
    fail('The file has no "tables" or "counts" block.')
  }
  const known = new Set(TABLES.map((t) => t.name))
  const unknown = Object.keys(data.tables).filter((t) => !known.has(t))
  if (unknown.length) {
    fail(
      `The file has tables this script does not know: ${unknown.join(', ')}. ` +
        'Add them to TABLES in scripts/restore.mjs (in foreign-key order).',
    )
  }
  const tables = {}
  for (const { name } of TABLES) {
    const rows = data.tables[name] ?? []
    if (!Array.isArray(rows)) fail(`tables.${name} is not an array.`)
    const expected = data.counts[name] ?? 0
    if (rows.length !== expected) {
      fail(`The file is damaged: ${name} has ${rows.length} rows, counts says ${expected}.`)
    }
    // The owner id is never taken from a file: the database fills it from the signed-in user.
    tables[name] = rows.map(({ user_id: _ignored, ...row }) => row)
  }
  if (tables.user_settings.length > 1) fail('The file has more than one user_settings row.')
  return { exportedAt: data.exported_at, tables }
}

/** Orders rows so a parent row is always inserted before its children. */
function parentsFirst(rows, column) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const state = new Map() // 1 = visiting, 2 = done
  const out = []
  const visit = (row) => {
    if (state.get(row.id) === 2) return
    if (state.get(row.id) === 1) fail(`Cycle in ${column} at row ${row.id}.`)
    state.set(row.id, 1)
    const parent = row[column] == null ? undefined : byId.get(row[column])
    if (parent) visit(parent)
    state.set(row.id, 2)
    out.push(row)
  }
  rows.forEach(visit)
  return out
}

// ---------- database ----------

function check(error, what) {
  if (!error) return
  let hint = ''
  if (/column/i.test(error.message) && /find|exist/i.test(error.message)) {
    hint = ' (the database schema is older than the file: run npm run db:push and try again)'
  }
  fail(`${what}: ${error.message}${hint}`)
}

async function countRows(db, table) {
  const { count, error } = await db.from(table).select('*', { count: 'exact', head: true })
  check(error, `Counting ${table}`)
  return count ?? 0
}

/** The target must hold nothing but the trigger's seed rows; otherwise refuse to touch it. */
async function assertEmpty(db) {
  const problems = []
  for (const { name } of TABLES) {
    if (name === 'user_settings') continue
    const n = await countRows(db, name)
    const allowed = SEEDED[name] ?? 0
    if (n > allowed) problems.push(`${name}: ${n} rows`)
  }
  const { data: projects, error } = await db.from('projects').select('is_inbox')
  check(error, 'Reading projects')
  if (projects.some((p) => !p.is_inbox)) problems.push('projects: a project other than the Inbox')
  if (problems.length) {
    fail(
      'The target project is not empty, nothing was changed:\n  ' +
        problems.join('\n  ') +
        '\nRestore only into a new, empty project. Check VITE_SUPABASE_URL.',
    )
  }
}

async function restoreSettings(db, userId, rows) {
  if (!rows.length) return
  const { data, error } = await db.from('user_settings').select('user_id')
  check(error, 'Reading user_settings')
  const result = data.length
    ? await db.from('user_settings').update(rows[0]).eq('user_id', userId)
    : await db.from('user_settings').insert(rows[0])
  check(result.error, 'Writing user_settings')
}

async function deleteSeeds(db, userId) {
  // Categories and labels first: nothing references them yet. Deleting the Inbox is safe: it is empty.
  for (const table of ['categories', 'labels', 'projects']) {
    const { error } = await db.from(table).delete().eq('user_id', userId)
    check(error, `Deleting seeded ${table}`)
  }
}

async function insertTable(db, { name, parent }, rows) {
  const ordered = parent ? parentsFirst(rows, parent) : rows
  for (let i = 0; i < ordered.length; i += BATCH) {
    const chunk = ordered.slice(i, i + BATCH)
    const { error } = await db.from(name).insert(chunk)
    check(error, `Inserting ${name} rows ${i + 1}..${i + chunk.length}`)
  }
}

/** Deletes every row of the user except settings, children first. Used to undo a failed run. */
async function wipe(db, userId) {
  for (const { name } of [...TABLES].reverse()) {
    if (name === 'user_settings') continue
    const { error } = await db.from(name).delete().eq('user_id', userId)
    check(error, `Cleanup of ${name}`)
  }
}

async function verify(db, tables) {
  const report = []
  for (const { name } of TABLES) {
    const expected = tables[name].length
    // A file without a settings row keeps the seeded one.
    if (name === 'user_settings' && expected === 0) continue
    const actual = await countRows(db, name)
    report.push({ table: name, file: expected, database: actual, ok: expected === actual })
  }
  console.table(report.map((r) => ({ ...r, ok: r.ok ? 'ok' : 'MISMATCH' })))
  const bad = report.filter((r) => !r.ok).map((r) => r.table)
  if (bad.length) fail(`Row counts differ from the file: ${bad.join(', ')}`)
}

// ---------- main ----------

async function main() {
  const { file, dryRun } = parseArgs(process.argv.slice(2))
  const env = readEnv()
  const { exportedAt, tables } = readExport(file)
  const total = Object.values(tables).reduce((sum, rows) => sum + rows.length, 0)
  console.log(`File: ${file} (exported ${exportedAt ?? 'unknown'}, ${total} rows)`)
  console.log(`Target: ${new URL(env.url).host}`)

  const db = createClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: auth, error: authError } = await db.auth.signInWithPassword({
    email: env.email,
    password: env.password,
  })
  check(authError, 'Sign-in')
  const userId = auth.user.id

  try {
    await assertEmpty(db)
    if (dryRun) {
      console.table(TABLES.map(({ name }) => ({ table: name, rows: tables[name].length })))
      console.log(
        'Dry run: the file is valid, sign-in works, the target is empty. Nothing written.',
      )
      return
    }

    let written = false
    try {
      await restoreSettings(db, userId, tables.user_settings)
      written = true
      await deleteSeeds(db, userId)
      for (const table of TABLES) {
        if (table.name === 'user_settings') continue
        await insertTable(db, table, tables[table.name])
        console.log(`  ${table.name}: ${tables[table.name].length}`)
      }
      await verify(db, tables)
    } catch (error) {
      if (written) {
        console.error(`\nRestore failed: ${error.message}\nRemoving the rows written so far...`)
        try {
          await wipe(db, userId)
          console.error(
            'Cleanup done: the project is empty again. Fix the cause and run the restore again.',
          )
        } catch (cleanupError) {
          console.error(
            `CLEANUP FAILED: ${cleanupError.message}\n` +
              'The project holds a partial restore. Delete the project and start over with a new one.',
          )
        }
      }
      throw error
    }
    console.log('Restore complete: every table matches the counts in the file.')
  } finally {
    // Local scope: do not sign the user out on their other devices.
    await db.auth.signOut({ scope: 'local' })
  }
}

main().catch((error) => {
  console.error(`\nERROR: ${error instanceof RestoreError ? error.message : error.stack}`)
  process.exitCode = 1
})
