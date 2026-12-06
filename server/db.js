import { randomUUID } from 'node:crypto'
import schema from './schema.js'
import bcrypt from 'bcryptjs'
import pg from 'pg'

export const tracks = ['web', 'ml']
export const kinds = ['task', 'project', 'module', 'note', 'quiz']
export const isId = value => typeof value === 'string' && /^(?:[a-f0-9]{24}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(value)
let pool
let ready

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw Object.assign(new Error('Set DATABASE_URL to your PostgreSQL connection string.'), { status: 503 })
  }
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10000, allowExitOnIdle: true })
    pool.on('error', error => console.error('Idle PostgreSQL connection error', error.code ?? error.name))
  }
  return pool
}

async function initialize() {
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(806722410)')
    await client.query(schema)
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function connect() {
  ready ??= initialize().catch(error => { ready = undefined; throw error })
  return ready
}
export function query(sql, values = []) {
  return getPool().query(sql, values)
}
export async function one(sql, values) {
  return (await query(sql, values)).rows[0]
}
export async function disconnect() {
  await pool?.end()
  pool = undefined
  ready = undefined
}

export async function provisionAdmin(email, password) {
  email = email?.trim().toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error('Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD of 12 or more characters (maximum 72 bytes).')
  }
  const existing = await one('SELECT role FROM users WHERE email = $1', [email])
  if (existing?.role === 'admin') return
  if (!existing) {
    const created = await one(`
      INSERT INTO users (id, name, email, password, role)
      VALUES ($1, 'Cosmodex Admin', $2, $3, 'admin')
      ON CONFLICT (email) DO NOTHING RETURNING id
    `, [randomUUID(), email, await bcrypt.hash(password, 12)])
    if (created || (await one('SELECT role FROM users WHERE email = $1', [email]))?.role === 'admin') return
  }
  throw new Error('Use an email address that is not registered as a student.')
}
