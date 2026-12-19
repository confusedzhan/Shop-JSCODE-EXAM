import crypto from 'node:crypto'
import { config } from '../config.js'
import { HttpError } from '../lib/errors.js'

export const CSRF_COOKIE = 'shyn_csrf'
export const CSRF_HEADER = 'x-csrf-token'
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Сравнение за постоянное время: по времени ответа нельзя подобрать токен */
export function tokensMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) return false
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

/**
 * Защита от CSRF по схеме double-submit cookie (+ SameSite=Strict у cookie с токеном входа).
 * Сервер кладёт случайный токен в cookie, фронтенд читает его и повторяет в заголовке X-CSRF-Token.
 * Чужой сайт может заставить браузер отправить cookie, но прочитать её и выставить заголовок не может.
 */
export function csrfProtection(req, res, next) {
  let token = req.cookies?.[CSRF_COOKIE]
  if (!token) {
    token = crypto.randomBytes(24).toString('hex')
    res.cookie(CSRF_COOKIE, token, { httpOnly: false, secure: config.cookieSecure, sameSite: 'strict', path: '/' })
  }
  req.csrfToken = token
  if (SAFE_METHODS.has(req.method)) return next()
  if (!tokensMatch(req.get(CSRF_HEADER), req.cookies?.[CSRF_COOKIE])) {
    return next(new HttpError(403, 'Неверный CSRF-токен. Обновите страницу', { code: 'csrf' }))
  }
  next()
}
