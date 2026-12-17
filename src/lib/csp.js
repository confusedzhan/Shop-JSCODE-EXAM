/**
 * Модуль B2, тема 6: разбор и аудит Content Security Policy.
 */

export function getPagePolicy() {
  const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]')
  return meta ? meta.getAttribute('content') : null
}

export function parseCsp(policy) {
  const directives = new Map()
  for (const part of String(policy || '').split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) continue
    const name = tokens[0].toLowerCase()
    if (!directives.has(name)) directives.set(name, tokens.slice(1)) // повтор директивы браузер игнорирует
  }
  return directives
}

const FETCH_FALLBACK = ['script-src', 'style-src', 'img-src', 'connect-src', 'font-src', 'object-src', 'frame-src', 'worker-src', 'media-src']

export function auditCsp(policy, { deliveredViaMeta = true } = {}) {
  const d = parseCsp(policy)
  const warnings = []
  const add = (level, directive, text) => warnings.push({ level, directive, text })

  if (d.size === 0) {
    add('danger', '—', 'Политика пустая или не найдена')
    return { directives: d, warnings }
  }

  const effective = (name) => d.get(name) ?? (FETCH_FALLBACK.includes(name) ? d.get('default-src') : undefined)

  if (!d.has('default-src')) add('warn', 'default-src', 'Нет default-src: типы ресурсов без своей директивы ничем не ограничены')

  const script = effective('script-src')
  if (!script) add('danger', 'script-src', 'Скрипты не ограничены: нет ни script-src, ни default-src')
  else {
    if (script.includes("'unsafe-inline'") && !script.some((s) => s.startsWith("'nonce-") || s.startsWith("'sha"))) {
      add('danger', 'script-src', "'unsafe-inline' разрешает любые встроенные скрипты — защита от XSS фактически отключена")
    }
    if (script.includes("'unsafe-eval'")) add('danger', 'script-src', "'unsafe-eval' разрешает eval() и new Function()")
    if (script.includes('*')) add('danger', 'script-src', 'Звёздочка разрешает скрипты с любого сайта')
    if (script.includes('data:')) add('danger', 'script-src', 'data: в script-src позволяет внедрить скрипт как data-URL')
    if (script.some((s) => s === 'http:' || s.startsWith('http://'))) add('warn', 'script-src', 'Скрипты по http можно подменить в пути')
    if (script.includes('https:')) add('warn', 'script-src', 'https: разрешает скрипты с любого HTTPS-сайта')
  }

  const style = effective('style-src')
  if (style?.includes("'unsafe-inline'")) add('info', 'style-src', "'unsafe-inline' для стилей: менее опасно, чем для скриптов, но позволяет CSS-инъекции")

  const object = effective('object-src')
  if (!object || !object.includes("'none'")) add('warn', 'object-src', "Рекомендуется object-src 'none' (плагины <object>/<embed>)")

  if (!d.has('base-uri')) add('warn', 'base-uri', 'Нет base-uri: внедрённый <base href> может подменить адреса относительных скриптов')
  if (!d.has('form-action')) add('info', 'form-action', 'Нет form-action: формы могут отправляться на любой адрес')

  const connect = effective('connect-src')
  if (connect?.includes('*')) add('warn', 'connect-src', 'fetch разрешён на любой адрес — украденные данные можно отправить куда угодно')

  if (deliveredViaMeta) {
    if (d.has('frame-ancestors')) add('warn', 'frame-ancestors', 'frame-ancestors в meta-теге браузер игнорирует — нужен HTTP-заголовок')
    else add('info', 'frame-ancestors', 'Защита от кликджекинга (frame-ancestors) невозможна через meta — только заголовком сервера')
    if (d.has('report-uri') || d.has('report-to')) add('info', 'report-uri', 'Отчёты о нарушениях из meta-тега не отправляются')
    if (d.has('sandbox')) add('warn', 'sandbox', 'sandbox в meta-теге не поддерживается')
  }

  return { directives: d, warnings }
}

/** sha256-хеш inline-скрипта для CSP, посчитанный через crypto.subtle */
export async function cspHashFor(scriptText) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scriptText))
  const binary = String.fromCharCode(...new Uint8Array(digest))
  return `'sha256-${btoa(binary)}'`
}
