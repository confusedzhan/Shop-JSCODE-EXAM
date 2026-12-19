import sanitizeHtml from 'sanitize-html'

// Тот же белый список, что и на фронтенде (src/lib/sanitize.js с DOMPurify):
// только оформление текста, без атрибутов, ссылок, картинок и стилей.
export const REVIEW_TAGS = ['b', 'strong', 'i', 'em', 'u', 'p', 'br', 'ul', 'ol', 'li', 'blockquote']

export function sanitizeReviewHtml(html) {
  return sanitizeHtml(String(html ?? ''), {
    allowedTags: REVIEW_TAGS,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
    // Содержимое script/style удаляется целиком, а не превращается в текст
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe'],
  }).trim()
}

/** Обычный текст без HTML: имя, город, название товара */
export function plainText(value) {
  return sanitizeHtml(String(value ?? ''), { allowedTags: [], allowedAttributes: {} }).trim()
}
