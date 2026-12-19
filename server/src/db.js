import mysql from 'mysql2/promise'
import { config } from './config.js'

let pool = null

/**
 * Пул соединений с MySQL. Все запросы идут через плейсхолдеры `?`:
 * mysql2 отправляет значения отдельно от текста запроса (prepared statements),
 * поэтому строка вида `' OR 1=1 --` остаётся просто строкой — SQL-инъекция невозможна.
 */
export function getPool() {
  if (pool) return pool
  const base = {
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    timezone: 'Z',
    decimalNumbers: true,
    ssl: config.db.ssl ? { rejectUnauthorized: true } : undefined,
  }
  pool = config.db.url
    ? mysql.createPool({ uri: config.db.url, ...base })
    : mysql.createPool({ ...base, host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, database: config.db.database })
  return pool
}

/** Prepared statement: SELECT возвращает строки, INSERT/UPDATE — ResultSetHeader */
export async function query(sql, params = []) {
  const [rows] = await getPool().execute(sql, params)
  return rows
}

/** Выполнить несколько запросов в одной транзакции */
export async function transaction(fn) {
  const conn = await getPool().getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn({
      query: async (sql, params = []) => (await conn.execute(sql, params))[0],
    })
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

export async function closePool() {
  if (pool) await pool.end()
  pool = null
}
