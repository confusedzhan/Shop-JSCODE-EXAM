import { Router } from 'express'
import { query, transaction } from '../db.js'
import { audit } from '../lib/audit.js'
import { notFound } from '../lib/errors.js'
import { pageResult, paginate } from '../lib/pagination.js'
import { plainText } from '../lib/sanitize.js'
import { productIdSchema, productListSchema, productSchema, productUpdateSchema } from '../lib/schemas.js'
import { requireAdmin } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

export const productsRouter = Router()

// Сортировка только из белого списка: имя столбца нельзя передать плейсхолдером,
// поэтому пользовательская строка в ORDER BY никогда не попадает
const ORDER_BY = {
  popular: 'p.rating DESC, p.title ASC',
  cheap: 'p.price ASC, p.title ASC',
  expensive: 'p.price DESC, p.title ASC',
  name: 'p.title ASC',
  new: 'p.created_at DESC, p.id DESC',
}

const SELECT_PRODUCT = `
  SELECT p.id, p.title, c.name AS category, p.price, p.rating, p.stock, p.icon, p.image, p.color,
         p.description, p.specs, p.link, p.created_at AS createdAt, p.updated_at AS updatedAt
  FROM products p JOIN categories c ON c.id = p.category_id`

/** MySQL отдаёт JSON уже объектом, MariaDB (XAMPP) — строкой */
export function toProduct(row) {
  let specs = row.specs
  if (typeof specs === 'string') {
    try {
      specs = JSON.parse(specs)
    } catch {
      specs = []
    }
  }
  return { ...row, rating: Number(row.rating), specs: Array.isArray(specs) ? specs : [] }
}

/** % и _ в поисковой строке — обычные символы, а не шаблоны LIKE */
const likeEscape = (s) => s.replace(/[\\%_]/g, (ch) => `\\${ch}`)

export function buildProductFilter({ q, category, inStock, minPrice, maxPrice }) {
  const where = []
  const params = []
  if (q) {
    where.push('(p.title LIKE ? OR p.description LIKE ? OR c.name LIKE ?)')
    const like = `%${likeEscape(q)}%`
    params.push(like, like, like)
  }
  if (category) {
    where.push('c.name = ?')
    params.push(category)
  }
  if (inStock) where.push('p.stock > 0')
  if (minPrice !== undefined) {
    where.push('p.price >= ?')
    params.push(minPrice)
  }
  if (maxPrice !== undefined) {
    where.push('p.price <= ?')
    params.push(maxPrice)
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

// GET /api/products?q=&category=&sort=&inStock=1&minPrice=&maxPrice=&page=1&limit=12
productsRouter.get('/', validate(productListSchema, 'query'), async (req, res) => {
  const filters = req.valid.query
  const { page, limit, offset } = paginate(filters.page, filters.limit, 100)
  const { sql, params } = buildProductFilter(filters)
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id ${sql}`, params)
  // LIMIT/OFFSET — целые числа после проверки схемой, их можно подставить в текст запроса
  const rows = await query(`${SELECT_PRODUCT} ${sql} ORDER BY ${ORDER_BY[filters.sort]} LIMIT ${limit} OFFSET ${offset}`, params)
  res.json(pageResult(rows.map(toProduct), Number(total), { page, limit }))
})

productsRouter.get('/:id', validate(productIdSchema, 'params'), async (req, res) => {
  const [row] = await query(`${SELECT_PRODUCT} WHERE p.id = ?`, [req.valid.params.id])
  if (!row) throw notFound('Товар')
  res.json(toProduct(row))
})

async function categoryId(db, name) {
  await db.query('INSERT IGNORE INTO categories (name) VALUES (?)', [name])
  const [row] = await db.query('SELECT id FROM categories WHERE name = ?', [name])
  return row.id
}

const clean = (p) => ({
  ...p,
  ...(p.title !== undefined && { title: plainText(p.title) }),
  ...(p.category !== undefined && { category: plainText(p.category) }),
  ...(p.description !== undefined && { description: plainText(p.description) }),
  ...(p.specs !== undefined && { specs: p.specs.map(plainText) }),
})

// ───── Только для администратора ─────
productsRouter.post('/', requireAdmin, validate(productSchema), async (req, res) => {
  const p = clean(req.valid.body)
  await transaction(async (db) => {
    const catId = await categoryId(db, p.category)
    await db.query(
      `INSERT INTO products (id, title, category_id, price, rating, stock, icon, image, color, description, specs, link)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.id, p.title, catId, p.price, p.rating, p.stock, p.icon, p.image ?? null, p.color, p.description, JSON.stringify(p.specs), p.link ?? null],
    )
  })
  await audit(req, 'product_created', { id: p.id, title: p.title })
  const [row] = await query(`${SELECT_PRODUCT} WHERE p.id = ?`, [p.id])
  res.status(201).json(toProduct(row))
})

const COLUMNS = { title: 'title', price: 'price', rating: 'rating', stock: 'stock', icon: 'icon', image: 'image', color: 'color', description: 'description', link: 'link' }

productsRouter.put('/:id', requireAdmin, validate(productIdSchema, 'params'), validate(productUpdateSchema), async (req, res) => {
  const { id } = req.valid.params
  const p = clean(req.valid.body)
  const found = await transaction(async (db) => {
    const [exists] = await db.query('SELECT id FROM products WHERE id = ?', [id])
    if (!exists) return false
    const sets = []
    const params = []
    for (const [key, column] of Object.entries(COLUMNS)) {
      if (p[key] === undefined) continue
      sets.push(`${column} = ?`)
      params.push(p[key])
    }
    if (p.specs !== undefined) {
      sets.push('specs = ?')
      params.push(JSON.stringify(p.specs))
    }
    if (p.category !== undefined) {
      sets.push('category_id = ?')
      params.push(await categoryId(db, p.category))
    }
    if (sets.length) await db.query(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, [...params, id])
    return true
  })
  if (!found) throw notFound('Товар')
  await audit(req, 'product_updated', { id, fields: Object.keys(p) })
  const [row] = await query(`${SELECT_PRODUCT} WHERE p.id = ?`, [id])
  res.json(toProduct(row))
})

productsRouter.delete('/:id', requireAdmin, validate(productIdSchema, 'params'), async (req, res) => {
  const { id } = req.valid.params
  const [used] = await query('SELECT COUNT(*) AS n FROM order_items WHERE product_id = ?', [id])
  if (Number(used.n) > 0) {
    // Товар из оформленных заказов не удаляем, чтобы не потерять историю — только обнуляем остаток
    const result = await query('UPDATE products SET stock = 0 WHERE id = ?', [id])
    if (!result.affectedRows) throw notFound('Товар')
    await audit(req, 'product_hidden', { id })
    return res.json({ hidden: true, message: 'Товар есть в заказах: остаток обнулён вместо удаления' })
  }
  const result = await query('DELETE FROM products WHERE id = ?', [id])
  if (!result.affectedRows) throw notFound('Товар')
  await audit(req, 'product_deleted', { id })
  res.status(204).end()
})

export const categoriesRouter = Router()

categoriesRouter.get('/', async (_req, res) => {
  const rows = await query(
    `SELECT c.name, COUNT(p.id) AS count FROM categories c
     LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id, c.name HAVING count > 0 ORDER BY MIN(p.id)`,
  )
  res.json(rows.map((r) => ({ name: r.name, count: Number(r.count) })))
})
