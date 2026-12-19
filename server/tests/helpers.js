// Общая подготовка интеграционных тестов: отдельная тестовая база.
// Локально поднимается временный MySQL (mysql-memory-server), в CI — сервис MySQL из GitHub Actions
// (тогда задано TEST_DB_EXTERNAL=1 и DB_HOST/DB_PORT/DB_USER/DB_PASSWORD).
import mysql from 'mysql2/promise'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET ??= 'test-secret'
process.env.ADMIN_EMAIL = 'admin@test.kz'
process.env.ADMIN_PASSWORD = 'Admin-pass-123'

export async function startTestDb() {
  let stopServer = async () => {}
  if (process.env.TEST_DB_EXTERNAL !== '1') {
    const { createDB } = await import('mysql-memory-server')
    const db = await createDB({ version: '8.4.x', logLevel: 'ERROR' })
    Object.assign(process.env, { DB_HOST: '127.0.0.1', DB_PORT: String(db.port), DB_USER: db.username, DB_PASSWORD: '' })
    stopServer = () => db.stop()
  }
  process.env.DB_NAME = 'shyn_test'

  // Каждый прогон — с чистой базой
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  })
  await conn.query('DROP DATABASE IF EXISTS shyn_test')
  await conn.end()

  // Модули читают настройки при импорте, поэтому импортируем их после выставления переменных
  const { initDatabase } = await import('../db/init.js')
  await initDatabase({ log: () => {} })
  const { createApp } = await import('../src/app.js')
  const { closePool } = await import('../src/db.js')
  return {
    app: createApp(),
    async stop() {
      await closePool()
      await stopServer()
    },
  }
}

/** Достаёт CSRF-токен из Set-Cookie ответа */
export function csrfFrom(res) {
  const cookies = res.headers['set-cookie'] ?? []
  const raw = cookies.find((c) => c.startsWith('shyn_csrf='))
  return raw ? raw.split(';')[0].split('=')[1] : null
}
