/**
 * Клиент REST API (сервер — папка server/). Все запросы идут на тот же адрес, что и сайт (/api/...),
 * поэтому подходят под CSP connect-src 'self', а cookie входа отправляются автоматически.
 * Для изменяющих запросов добавляется заголовок X-CSRF-Token (значение из cookie shyn_csrf).
 */
export const API_BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? (status === 0 ? 'Сервер недоступен' : `Ошибка сервера (${status})`))
    this.status = status
    this.code = body?.error?.code
    this.fields = body?.error?.fields ?? {}
  }
}

function readCookie(name) {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1)
}

async function ensureCsrf() {
  let token = readCookie('shyn_csrf')
  if (!token) {
    // Любой GET-запрос к API выставляет cookie с CSRF-токеном
    await fetch(`${API_BASE}/auth/me`, { credentials: 'same-origin' })
    token = readCookie('shyn_csrf')
  }
  return token ?? ''
}

export async function api(path, { method = 'GET', body, query, signal } = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin)
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
  }
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers['X-CSRF-Token'] = await ensureCsrf()

  let response
  try {
    response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin', signal })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError(0)
  }
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, data)
  return data
}
