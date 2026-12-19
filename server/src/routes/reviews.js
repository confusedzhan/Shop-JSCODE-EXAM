import { Router } from 'express'
import { query } from '../db.js'
import { audit } from '../lib/audit.js'
import { notFound } from '../lib/errors.js'
import { pageResult, paginate } from '../lib/pagination.js'
import { sanitizeReviewHtml } from '../lib/sanitize.js'
import { numericIdSchema, productIdSchema, reviewListSchema, reviewSchema } from '../lib/schemas.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { HttpError } from '../lib/errors.js'

// Вложенный маршрут: /api/products/:id/reviews
export const productReviewsRouter = Router({ mergeParams: true })

const toReview = (r) => ({ id: r.id, productId: r.product_id, author: r.author, rating: r.rating, html: r.html, date: r.created_at, userId: r.user_id })

productReviewsRouter.get('/', validate(productIdSchema, 'params'), validate(reviewListSchema, 'query'), async (req, res) => {
  const { id } = req.valid.params
  const { page, limit, offset } = paginate(req.valid.query.page, req.valid.query.limit, 50)
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM reviews WHERE product_id = ?', [id])
  const rows = await query(`SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`, [id])
  res.json(pageResult(rows.map(toReview), Number(total), { page, limit }))
})

productReviewsRouter.post('/', requireAuth, validate(productIdSchema, 'params'), validate(reviewSchema), async (req, res) => {
  const { id } = req.valid.params
  const [product] = await query('SELECT id FROM products WHERE id = ?', [id])
  if (!product) throw notFound('Товар')
  // Санитизация на входе (sanitize-html) + на выходе во фронтенде (DOMPurify): два независимых слоя
  const html = sanitizeReviewHtml(req.valid.body.html)
  if (html.replace(/<[^>]*>/g, '').trim().length < 10) {
    throw new HttpError(422, 'Проверьте введённые данные', { fields: { html: 'После удаления запрещённых тегов текста осталось слишком мало' } })
  }
  const result = await query('INSERT INTO reviews (product_id, user_id, author, rating, html) VALUES (?, ?, ?, ?, ?)', [
    id,
    req.user.id,
    req.user.name,
    req.valid.body.rating,
    html,
  ])
  await audit(req, 'review_created', { productId: id, reviewId: result.insertId })
  const [row] = await query('SELECT * FROM reviews WHERE id = ?', [result.insertId])
  res.status(201).json(toReview(row))
})

export const reviewsRouter = Router()

reviewsRouter.delete('/:id', requireAdmin, validate(numericIdSchema, 'params'), async (req, res) => {
  const result = await query('DELETE FROM reviews WHERE id = ?', [req.valid.params.id])
  if (!result.affectedRows) throw notFound('Отзыв')
  await audit(req, 'review_deleted', { reviewId: req.valid.params.id })
  res.status(204).end()
})
