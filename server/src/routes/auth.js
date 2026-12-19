import bcrypt from 'bcryptjs'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { config } from '../config.js'
import { query } from '../db.js'
import { audit } from '../lib/audit.js'
import { HttpError } from '../lib/errors.js'
import { plainText } from '../lib/sanitize.js'
import { loginSchema, registerSchema } from '../lib/schemas.js'
import { authEvents } from '../metrics.js'
import { clearAuthCookie, setAuthCookie, signToken } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'

export const authRouter = Router()

// Защита от перебора паролей: не больше N попыток за 15 минут с одного IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new HttpError(429, 'Слишком много попыток. Попробуйте через 15 минут')),
})

// Хеш для несуществующей почты: время ответа не выдаёт, зарегистрирован ли адрес
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', config.bcryptRounds)

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.created_at })

authRouter.get('/me', (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null, csrfToken: req.csrfToken })
})

authRouter.post('/register', authLimiter, validate(registerSchema), async (req, res) => {
  const { name, email, password } = req.valid.body
  const [exists] = await query('SELECT id FROM users WHERE email = ?', [email])
  if (exists) throw new HttpError(409, 'Аккаунт с такой почтой уже есть', { fields: { email: 'Аккаунт с такой почтой уже есть' } })

  // bcrypt: медленный хеш с солью внутри. В базе — только хеш, сам пароль нигде не хранится
  const hash = await bcrypt.hash(password, config.bcryptRounds)
  const result = await query('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [plainText(name), email, hash])
  const [user] = await query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [result.insertId])

  setAuthCookie(res, signToken(user))
  authEvents.inc({ event: 'register' })
  await audit(req, 'register', { email }, user.id)
  req.log.info({ userId: user.id }, 'user registered')
  res.status(201).json({ user: publicUser(user) })
})

authRouter.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.valid.body
  const [user] = await query('SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = ?', [email])
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH)
  if (!user || !ok) {
    authEvents.inc({ event: 'login_failed' })
    await audit(req, 'login_failed', { email }, user?.id ?? null)
    req.log.warn({ email }, 'login failed')
    // Одинаковый ответ для «нет такой почты» и «неверный пароль»
    throw new HttpError(401, 'Неверная почта или пароль')
  }
  setAuthCookie(res, signToken(user))
  authEvents.inc({ event: 'login' })
  await audit(req, 'login', null, user.id)
  res.json({ user: publicUser(user) })
})

authRouter.post('/logout', async (req, res) => {
  if (req.user) {
    authEvents.inc({ event: 'logout' })
    await audit(req, 'logout')
  }
  clearAuthCookie(res)
  res.status(204).end()
})
