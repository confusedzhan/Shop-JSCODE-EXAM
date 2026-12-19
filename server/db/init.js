// Создаёт базу и таблицы (db/schema.sql) и заполняет стартовыми данными из public/data/*.json.
// Повторный запуск безопасен: существующие записи не перезаписываются.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import mysql from 'mysql2/promise'
import { config, sslOptions } from '../src/config.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.SEED_DATA_DIR ?? path.resolve(here, '../../public/data')

function connectionOptions(withDatabase) {
  const common = { multipleStatements: true, charset: 'utf8mb4', ssl: sslOptions(config.db) }
  if (config.db.url) return { uri: config.db.url, ...common }
  return {
    ...common,
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    ...(withDatabase ? { database: config.db.database } : {}),
  }
}

async function connectWithRetry(attempts = 30) {
  for (let i = 1; ; i++) {
    try {
      return await mysql.createConnection(connectionOptions(false))
    } catch (err) {
      if (i >= attempts) throw err
      console.log(`База ещё не готова (${err.code ?? err.message}), попытка ${i}/${attempts}…`)
      await new Promise((r) => setTimeout(r, 2000))
    }
  }
}

export async function initDatabase({ seed = true, log = console.log } = {}) {
  const conn = await connectWithRetry()
  try {
    if (!config.db.url) {
      // Имя базы нельзя передать плейсхолдером, поэтому разрешаем только безопасные символы
      if (!/^\w+$/.test(config.db.database)) throw new Error('DB_NAME: только латиница, цифры и _')
      await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
      await conn.query(`USE \`${config.db.database}\``)
    }
    await conn.query(await fs.readFile(path.join(here, 'schema.sql'), 'utf8'))
    log('Таблицы созданы (или уже были)')
    if (seed) await seedData(conn, log)
  } finally {
    await conn.end()
  }
}

async function readJson(file) {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), 'utf8'))
  } catch (err) {
    console.warn(`Не удалось прочитать ${file}: ${err.message}`)
    return []
  }
}

async function seedData(conn, log) {
  const products = await readJson('products.json')
  for (const name of [...new Set(products.map((p) => p.category))]) {
    await conn.execute('INSERT IGNORE INTO categories (name) VALUES (?)', [name])
  }
  let added = 0
  for (const p of products) {
    const [res] = await conn.execute(
      `INSERT IGNORE INTO products (id, title, category_id, price, rating, stock, icon, image, color, description, specs, link)
       VALUES (?, ?, (SELECT id FROM categories WHERE name = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.id, p.title, p.category, p.price, p.rating ?? 0, p.stock ?? 0, p.icon ?? '', p.image ?? null, p.color ?? '#334155', p.description ?? '', JSON.stringify(p.specs ?? []), p.link ?? null],
    )
    added += res.affectedRows
  }
  log(`Товары: добавлено ${added} из ${products.length}`)

  // Стартовые отзывы добавляем, только если таблица пустая. HTML сохраняется как есть —
  // в нём специально есть XSS, чтобы показать очистку на выходе (DOMPurify во фронтенде)
  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM reviews')
  if (Number(n) === 0) {
    const reviews = await readJson('reviews.json')
    for (const r of reviews) {
      await conn.execute(
        'INSERT IGNORE INTO reviews (product_id, author, rating, html, created_at) SELECT ?, ?, ?, ?, ? FROM products WHERE id = ?',
        [r.productId, r.author, r.rating, r.html, new Date(r.date ?? Date.now()), r.productId],
      )
    }
    log(`Отзывы: добавлено ${reviews.length}`)
  }

  // Администратор из переменных окружения (пароль в коде не хранится).
  // .env — источник истины: при каждом db:init пароль и роль администратора приводятся к значениям из .env
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  if (email && password) {
    if (password.length < 8) throw new Error('ADMIN_PASSWORD — минимум 8 символов')
    const [[existing]] = await conn.query('SELECT id FROM users WHERE email = ?', [email])
    if (existing) {
      // .env — источник истины: при каждом db:init роль и пароль приводятся к значениям из .env
      const hash = await bcrypt.hash(password, config.bcryptRounds)
      await conn.execute("UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?", [hash, existing.id])
      log(`Администратор: ${email} (уже был — роль и пароль обновлены из .env)`)
    } else {
      const hash = await bcrypt.hash(password, config.bcryptRounds)
      await conn.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [process.env.ADMIN_NAME ?? 'Администратор', email, hash])
      log(`Администратор создан: ${email}`)
    }
  } else {
    log('ADMIN_EMAIL/ADMIN_PASSWORD не заданы — администратор не создан (можно позже: npm run make-admin -- почта)')
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  initDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Ошибка инициализации базы:', err.message)
      process.exit(1)
    })
}
