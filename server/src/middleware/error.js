import { HttpError } from '../lib/errors.js'

export function notFoundHandler(req, _res, next) {
  next(new HttpError(404, `Маршрут ${req.method} ${req.path} не найден`))
}

/**
 * Единый формат ошибок: { error: { code, message, fields? } }.
 * Подробности внутренних ошибок (SQL, стек) пишутся в лог, но клиенту не отдаются.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Некорректный JSON в теле запроса')
  if (err.type === 'entity.too.large') err = new HttpError(413, 'Слишком большой запрос', { code: 'too_large' })
  if (err.code === 'ER_DUP_ENTRY') err = new HttpError(409, 'Такая запись уже существует')

  const status = err instanceof HttpError ? err.status : 500
  if (status >= 500) req.log?.error({ err }, 'unhandled error')
  else req.log?.info({ status, code: err.code }, err.message)

  res.status(status).json({
    error: {
      code: err instanceof HttpError ? err.code : 'internal_error',
      message: status >= 500 ? 'Внутренняя ошибка сервера' : err.message,
      ...(err.fields ? { fields: err.fields } : {}),
    },
  })
}
