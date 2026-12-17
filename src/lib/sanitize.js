import DOMPurify from 'dompurify'

/**
 * Модуль B2, тема 3: отзывы с форматированием.
 * Белый список тегов — только оформление текста. Никаких атрибутов, ссылок, картинок,
 * стилей и форм: всё остальное DOMPurify вырезает.
 */
export const REVIEW_CONFIG = {
  ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 'p', 'br', 'ul', 'ol', 'li', 'blockquote'],
  ALLOWED_ATTR: [],
  ALLOW_DATA_ATTR: false, // по умолчанию DOMPurify пропускает data-*, нам они не нужны
  KEEP_CONTENT: true,
}

// Более мягкая настройка — для сравнения на странице «Витрина XSS»
export const DEFAULT_CONFIG = {}

/**
 * Предварительный проход до DOMPurify.
 * Пока DOMPurify разбирает строку, браузер успевает «дёрнуть» некоторые события
 * (svg onload, img onerror). Обработчик не выполнится — его блокирует наша CSP, —
 * но в консоли появится нарушение CSP. Поэтому внутри тегов атрибуты on*= заранее
 * переименовываются в data-off-*: они становятся безвредным текстом, а DOMPurify
 * дальше удаляет их по белому списку. Это дополнительный слой, основная защита — DOMPurify.
 */
export function disarmEventHandlers(html) {
  return String(html ?? '').replace(/<[^>]*>/g, (tag) => tag.replace(/([\s/"'])on([a-z]+\s*=)/gi, '$1data-off-$2'))
}

export function sanitizeReview(html) {
  return DOMPurify.sanitize(disarmEventHandlers(html), REVIEW_CONFIG)
}

export function sanitizeWith(html, config) {
  return DOMPurify.sanitize(disarmEventHandlers(html), config)
}

/**
 * Проверка, что результат очистки безопасен: нет исполняемых тегов,
 * обработчиков событий и опасных протоколов.
 */
export function isNeutralized(cleanHtml) {
  // DOMParser создаёт отдельный inert-документ: скрипты и обработчики в нём не выполняются
  const doc = new DOMParser().parseFromString(cleanHtml, 'text/html')
  const dangerousTags = 'script,iframe,frame,object,embed,meta,link,base'
  if (doc.body.querySelector(dangerousTags)) return false
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of el.attributes) {
      if (/^on/i.test(attr.name)) return false
      if (/^\s*(javascript|data|vbscript):/i.test(attr.value)) return false
      if (attr.name === 'style' && /url\s*\(/i.test(attr.value)) return false
    }
  }
  return true
}
