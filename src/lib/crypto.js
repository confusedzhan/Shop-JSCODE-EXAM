// Все хеши считаются в браузере через Web Crypto API (crypto.subtle).

const encoder = new TextEncoder()

export function bufferToHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function randomHex(bytes = 16) {
  return bufferToHex(crypto.getRandomValues(new Uint8Array(bytes)))
}

/**
 * Медленный хеш пароля с солью (PBKDF2-SHA-256).
 * Используется для учебных аккаунтов, которые живут только в памяти вкладки.
 */
export async function pbkdf2Hex(password, saltHex, iterations = 100_000) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)))
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return bufferToHex(bits)
}

/** Сравнение строк за постоянное время (чтобы не давать подсказок по времени ответа) */
export function safeEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
