import crypto from 'node:crypto'
import { Router } from 'express'
import { query, transaction } from '../db.js'
import { audit } from '../lib/audit.js'
import { HttpError } from '../lib/errors.js'
import { pageResult, paginate } from '../lib/pagination.js'
import { plainText } from '../lib/sanitize.js'
import { adminListSchema, orderSchema } from '../lib/schemas.js'
import { ordersCreated, ordersRevenue } from '../metrics.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

export const ordersRouter = Router()

const toOrder = (o) => ({
  id: o.public_id,
  name: o.customer_name,
  phone: o.phone,
  city: o.city,
  total: o.total,
  cardLast4: o.card_last4,
  status: o.status,
  createdAt: o.created_at,
  ...(o.user_email !== undefined && { user: { id: o.user_id, email: o.user_email } }),
})

export async function loadItems(orderIds) {
  if (!orderIds.length) return new Map()
  const rows = await query(
    `SELECT order_id, product_id AS id, title, price, qty FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')})`,
    orderIds,
  )
  const map = new Map()
  for (const r of rows) map.set(r.order_id, [...(map.get(r.order_id) ?? []), { id: r.id, title: r.title, price: r.price, qty: r.qty }])
  return map
}

export async function withItems(rows) {
  const items = await loadItems(rows.map((r) => r.id))
  return rows.map((r) => ({ ...toOrder(r), items: items.get(r.id) ?? [] }))
}

/**
 * Оформление заказа. Цены и остатки берутся только из базы: клиент присылает лишь id и количество,
 * поэтому подменить цену в запросе нельзя. Списание остатка и запись заказа — одна транзакция
 * с блокировкой строк (FOR UPDATE): два покупателя не купят последний товар одновременно.
 */
ordersRouter.post('/', requireAuth, validate(orderSchema), async (req, res) => {
  const { name, phone, city, card, items } = req.valid.body
  // Одинаковые товары в запросе складываем
  const qtyById = new Map()
  for (const i of items) qtyById.set(i.id, (qtyById.get(i.id) ?? 0) + i.qty)
  const ids = [...qtyById.keys()]

  const order = await transaction(async (db) => {
    const products = await db.query(
      `SELECT id, title, price, stock FROM products WHERE id IN (${ids.map(() => '?').join(',')}) FOR UPDATE`,
      ids,
    )
    const byId = new Map(products.map((p) => [p.id, p]))
    const fields = {}
    for (const [id, qty] of qtyById) {
      const p = byId.get(id)
      if (!p) fields[id] = 'Товар не найден'
      else if (p.stock < qty) fields[id] = p.stock === 0 ? `«${p.title}» закончился` : `«${p.title}»: в наличии только ${p.stock} шт.`
    }
    if (Object.keys(fields).length) throw new HttpError(409, Object.values(fields).join('. '), { code: 'out_of_stock', fields })

    const total = ids.reduce((sum, id) => sum + byId.get(id).price * qtyById.get(id), 0)
    const publicId = `SH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
    const result = await db.query(
      'INSERT INTO orders (public_id, user_id, customer_name, phone, city, total, card_last4) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [publicId, req.user.id, plainText(name), phone, plainText(city), total, card.slice(-4)],
    )
    for (const id of ids) {
      const p = byId.get(id)
      await db.query('INSERT INTO order_items (order_id, product_id, title, price, qty) VALUES (?, ?, ?, ?, ?)', [result.insertId, id, p.title, p.price, qtyById.get(id)])
      await db.query('UPDATE products SET stock = stock - ? WHERE id = ?', [qtyById.get(id), id])
    }
    const [row] = await db.query('SELECT * FROM orders WHERE id = ?', [result.insertId])
    return row
  })

  ordersCreated.inc()
  ordersRevenue.inc(order.total)
  await audit(req, 'order_created', { order: order.public_id, total: order.total })
  req.log.info({ order: order.public_id, total: order.total }, 'order created')
  const [full] = await withItems([order])
  res.status(201).json(full)
})

// Мои заказы (история покупателя) с пагинацией
ordersRouter.get('/my', requireAuth, validate(adminListSchema, 'query'), async (req, res) => {
  const { page, limit, offset } = paginate(req.valid.query.page, req.valid.query.limit, 50)
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM orders WHERE user_id = ?', [req.user.id])
  const rows = await query(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`, [req.user.id])
  res.json(pageResult(await withItems(rows), Number(total), { page, limit }))
})
