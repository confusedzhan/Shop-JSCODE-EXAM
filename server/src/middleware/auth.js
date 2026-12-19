import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { query } from '../db.js'
import { HttpError } from '../lib/errors.js'

export const AUTH_COOKIE = 'shyn_token'

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { expiresIn: config.jwtTtl, algorithm: 'HS256' })
}

/** JWT лежит в httpOnly-cookie: JavaScript страницы (и XSS) не может его прочитать */
export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: 'strict',
    path: '/',
    maxAge: 2 * 60 * 60 * 1000,
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, { httpOnly: true, secure: config.cookieSecure, sameSite: 'strict', path: '/' })
}

/**
 * Читает пользователя из cookie (если есть). Роль берётся из базы, а не из токена:
 * если админ понизит пользователя, это подействует сразу, а не после истечения токена.
 */
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE]
  if (!token) return next()
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
    const [user] = await query('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [Number(payload.sub)])
    if (user) req.user = user
  } catch {
    // Просроченный или поддельный токен — считаем, что пользователь не вошёл
  }
  next()
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Войдите в аккаунт'))
  next()
}

export function requireAdmin(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Войдите в аккаунт'))
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Доступ только для администратора'))
  next()
}
