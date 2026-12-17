import { MAX_QTY } from './config.js'

/**
 * Безопасное чтение из localStorage (мера B1.5).
 * JSON.parse обёрнут в try/catch, структура проверяется функцией validate.
 * Испорченные данные не роняют приложение: ключ удаляется и возвращается fallback.
 */
export function readJson(key, validate, fallback) {
  let raw
  try {
    raw = localStorage.getItem(key)
  } catch {
    return fallback // localStorage недоступен (приватный режим, запрет cookies)
  }
  if (raw === null) return fallback

  try {
    const parsed = JSON.parse(raw)
    const valid = validate(parsed)
    if (valid === null) throw new Error('invalid structure')
    return valid
  } catch {
    console.warn(`[storage] Ключ "${key}" повреждён и сброшен`)
    try {
      localStorage.removeItem(key)
    } catch {
      /* ignore */
    }
    return fallback
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* переполнение или запрет хранилища — не критично для учебного магазина */
  }
}

/**
 * Проверка структуры корзины (мера B1.4 и B1.5).
 * В корзине храним ТОЛЬКО id и количество. Цена и сумма всегда берутся из каталога,
 * поэтому подмена цены в localStorage ничего не даёт.
 * Возвращает очищенный массив или null, если данные не похожи на корзину.
 */
export function validateCart(data) {
  if (!Array.isArray(data)) return null
  const seen = new Set()
  const result = []
  for (const item of data) {
    if (typeof item !== 'object' || item === null) return null
    const { id, qty } = item
    if (typeof id !== 'string' || !/^[a-z0-9-]{1,32}$/i.test(id)) return null
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return null
    if (seen.has(id)) return null
    seen.add(id)
    // Копируем только разрешённые поля: price, title и прочее из хранилища игнорируются
    result.push({ id, qty })
  }
  return result
}
