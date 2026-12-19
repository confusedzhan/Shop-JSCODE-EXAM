/** Ошибка с HTTP-статусом: бросается в обработчиках, превращается в JSON в errorHandler */
export class HttpError extends Error {
  constructor(status, message, { code, fields } = {}) {
    super(message)
    this.status = status
    this.code = code ?? defaultCode(status)
    this.fields = fields
  }
}

function defaultCode(status) {
  return { 400: 'bad_request', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 409: 'conflict', 422: 'validation_error', 429: 'too_many_requests' }[status] ?? 'error'
}

export const notFound = (what = 'Ресурс') => new HttpError(404, `${what} не найден`)
