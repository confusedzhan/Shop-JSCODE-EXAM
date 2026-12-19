import { Router } from 'express'
import { query } from '../db.js'
import { audit } from '../lib/audit.js'
import { HttpError, notFound } from '../lib/errors.js'
import { pageResult, paginate } from '../lib/pagination.js'
import { adminListSchema, numericIdSchema, orderStatusSchema, userRoleSchema } from '../lib/schemas.js'
import { requireAdmin } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { publicUser } from './auth.js'
import { withItems } from './orders.js'

export const adminRouter = Router()
adminRouter.use(requireAdmin)

const likeEscape = (s) => `%${s.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`

adminRouter.get('/stats', async (_req, res) => {
  const [[users], [products], [orders], byStatus, top] = await Promise.all([
    query('SELECT COUNT(*) AS n FROM users'),
    query('SELECT COUNT(*) AS n, SUM(stock = 0) AS outOfStock FROM products'),
    query("SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total END), 0) AS revenue FROM orders"),
    query('SELECT status, COUNT(*) AS n FROM orders GROUP BY status'),
    query(
      `SELECT oi.product_id AS id, oi.title, SUM(oi.qty) AS qty FROM order_items oi
       JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled'
       GROUP BY oi.product_id, oi.title ORDER BY qty DESC LIMIT 5`,
    ),
  ])
  res.json({
    users: Number(users.n),
    products: Number(products.n),
    outOfStock: Number(products.outOfStock ?? 0),
    orders: Number(orders.n),
    revenue: Number(orders.revenue),
    ordersByStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.n)])),
    topProducts: top.map((t) => ({ ...t, qty: Number(t.qty) })),
  })
})

adminRouter.get('/users', validate(adminListSchema, 'query'), async (req, res) => {
  const { q } = req.valid.query
  const { page, limit, offset } = paginate(req.valid.query.page, req.valid.query.limit)
  const where = q ? 'WHERE name LIKE ? OR email LIKE ?' : ''
  const params = q ? [likeEscape(q), likeEscape(q)] : []
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM users ${where}`, params)
  const rows = await query(
    `SELECT u.id, u.name, u.email, u.role, u.created_at, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders
     FROM users u ${where} ORDER BY u.id DESC LIMIT ${limit} OFFSET ${offset}`,
    params,
  )
  res.json(pageResult(rows.map((u) => ({ ...publicUser(u), orders: Number(u.orders) })), Number(total), { page, limit }))
})

adminRouter.patch('/users/:id', validate(numericIdSchema, 'params'), validate(userRoleSchema), async (req, res) => {
  const { id } = req.valid.params
  if (id === req.user.id) throw new HttpError(400, 'Нельзя изменить собственную роль')
  const result = await query('UPDATE users SET role = ? WHERE id = ?', [req.valid.body.role, id])
  if (!result.affectedRows) throw notFound('Пользователь')
  await audit(req, 'role_changed', { userId: id, role: req.valid.body.role })
  const [user] = await query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [id])
  res.json(publicUser(user))
})

adminRouter.get('/orders', validate(adminListSchema, 'query'), async (req, res) => {
  const { q, status } = req.valid.query
  const { page, limit, offset } = paginate(req.valid.query.page, req.valid.query.limit)
  const where = []
  const params = []
  if (status) {
    where.push('o.status = ?')
    params.push(status)
  }
  if (q) {
    where.push('(o.public_id LIKE ? OR o.customer_name LIKE ? OR u.email LIKE ?)')
    params.push(likeEscape(q), likeEscape(q), likeEscape(q))
  }
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM orders o JOIN users u ON u.id = o.user_id ${sql}`, params)
  const rows = await query(
    `SELECT o.*, u.email AS user_email FROM orders o JOIN users u ON u.id = o.user_id ${sql}
     ORDER BY o.created_at DESC, o.id DESC LIMIT ${limit} OFFSET ${offset}`,
    params,
  )
  res.json(pageResult(await withItems(rows), Number(total), { page, limit }))
})

adminRouter.patch('/orders/:id', validate(orderStatusSchema), async (req, res) => {
  const publicId = String(req.params.id)
  if (!/^SH-[0-9A-F]{6}$/.test(publicId)) throw notFound('Заказ')
  const [order] = await query('SELECT id, status FROM orders WHERE public_id = ?', [publicId])
  if (!order) throw notFound('Заказ')
  const { status } = req.valid.body
  if (status === 'cancelled' && order.status !== 'cancelled') {
    // Отмена возвращает товары на склад
    const items = await query('SELECT product_id, qty FROM order_items WHERE order_id = ?', [order.id])
    for (const i of items) await query('UPDATE products SET stock = stock + ? WHERE id = ?', [i.qty, i.product_id])
  }
  await query('UPDATE orders SET status = ? WHERE id = ?', [status, order.id])
  await audit(req, 'order_status', { order: publicId, from: order.status, to: status })
  const rows = await query('SELECT o.*, u.email AS user_email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?', [order.id])
  const [full] = await withItems(rows)
  res.json(full)
})

adminRouter.get('/audit', validate(adminListSchema, 'query'), async (req, res) => {
  const { q } = req.valid.query
  const { page, limit, offset } = paginate(req.valid.query.page, req.valid.query.limit)
  const where = q ? 'WHERE a.action LIKE ? OR u.email LIKE ?' : ''
  const params = q ? [likeEscape(q), likeEscape(q)] : []
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ${where}`, params)
  const rows = await query(
    `SELECT a.id, a.action, a.details, a.ip, a.created_at AS createdAt, u.email
     FROM audit_log a LEFT JOIN users u ON u.id = a.user_id ${where}
     ORDER BY a.id DESC LIMIT ${limit} OFFSET ${offset}`,
    params,
  )
  res.json(pageResult(rows.map((r) => ({ ...r, details: typeof r.details === 'string' ? JSON.parse(r.details) : r.details })), Number(total), { page, limit }))
})
