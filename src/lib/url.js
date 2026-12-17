const ALLOWED_PROTOCOLS = new Set(['http:', 'https:'])

/**
 * Белый список протоколов для href и src (мера B1.2).
 * React экранирует текст, но не проверяет смысл URL: "javascript:alert(1)" в href
 * остаётся рабочей ссылкой. Поэтому любой URL из данных проходит через эту функцию.
 * Возвращает нормализованный URL или null.
 */
export function safeUrl(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return null
  try {
    const url = new URL(raw.trim(), window.location.href)
    return ALLOWED_PROTOCOLS.has(url.protocol) ? url.href : null
  } catch {
    return null
  }
}
