import { useEffect, useMemo, useState } from 'react'
import SecurityNote from '../../components/SecurityNote.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { auditCsp, cspHashFor, getPagePolicy } from '../../lib/csp.js'

const LEVEL_ICON = { danger: '⛔', warn: '⚠️', info: 'ℹ️' }
const WEAK_EXAMPLE = "default-src *; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; frame-ancestors 'none'"

function AuditResult({ audit }) {
  return (
    <>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Директива</th><th>Источники</th></tr></thead>
          <tbody>
            {[...audit.directives].map(([name, sources]) => (
              <tr key={name}><td className="mono">{name}</td><td className="mono break">{sources.join(' ') || '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Предупреждения ({audit.warnings.length})</h3>
      {audit.warnings.length === 0 ? (
        <p>✅ Замечаний нет</p>
      ) : (
        <ul className="warning-list">
          {audit.warnings.map((w, i) => (
            <li key={`${w.directive}-${i}`} className={`w-${w.level}`}>
              {LEVEL_ICON[w.level]} <code>{w.directive}</code> — {w.text}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default function PolicyPage() {
  useDocumentTitle('Политика сайта')
  const pagePolicy = useMemo(() => getPagePolicy(), [])
  const ownAudit = useMemo(() => auditCsp(pagePolicy ?? ''), [pagePolicy])
  const [pasted, setPasted] = useState(WEAK_EXAMPLE)
  const pastedAudit = useMemo(() => auditCsp(pasted), [pasted])

  const [script, setScript] = useState("console.log('Привет от разрешённого inline-скрипта')")
  const [hash, setHash] = useState('')
  useEffect(() => {
    let cancelled = false
    cspHashFor(script).then((h) => !cancelled && setHash(h))
    return () => { cancelled = true }
  }, [script])

  return (
    <>
      <h1>Политика сайта (Content Security Policy)</h1>
      <p className="lead">
        CSP говорит браузеру, откуда магазину разрешено загружать скрипты, стили, картинки и куда делать запросы. Если
        злоумышленник внедрит скрипт, браузер его заблокирует.
      </p>

      <section className="section">
        <h2>Политика этого магазина</h2>
        {pagePolicy ? (
          <>
            <p className="muted small">Прочитана из <code>&lt;meta http-equiv="Content-Security-Policy"&gt;</code> в index.html</p>
            <pre className="mono break policy">{pagePolicy}</pre>
            <AuditResult audit={ownAudit} />
          </>
        ) : (
          <SecurityNote tone="warn" title="Политика не найдена">
            <p>
              Вы в режиме разработки (<code>npm run dev</code>): Vite вставляет свои inline-скрипты для горячей перезагрузки,
              поэтому meta-тег CSP в dev отключён (см. vite.config.js). Откройте собранную версию (<code>npm run build</code> и <code>npm run preview</code>) или опубликованный сайт.
            </p>
          </SecurityNote>
        )}
      </section>

      <section className="section">
        <h2>Аудит другой политики</h2>
        <label className="field">
          <span>Вставьте строку политики</span>
          <textarea rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} maxLength={4000} spellCheck={false} />
        </label>
        <AuditResult audit={pastedAudit} />
      </section>

      <section className="section">
        <h2>Хеш для inline-скрипта</h2>
        <p className="muted">
          Вместо опасного <code>'unsafe-inline'</code> можно разрешить один конкретный встроенный скрипт по его хешу. Внедрённый
          через XSS скрипт не совпадёт с хешем и будет заблокирован. Хеш считается через <code>crypto.subtle</code>.
        </p>
        <label className="field">
          <span>Текст скрипта (без тегов script)</span>
          <textarea rows={2} value={script} onChange={(e) => setScript(e.target.value)} maxLength={2000} spellCheck={false} />
        </label>
        <p>Добавьте в script-src: <code className="break">{hash}</code></p>
      </section>

      <SecurityNote title="Ограничения и кликджекинг">
        <ul>
          <li>CSP проверяется на собранной версии: в <code>npm run dev</code> Vite вставляет свои скрипты.</li>
          <li>Директиву <code>frame-ancestors</code> браузер принимает только из HTTP-заголовка: её нужно знать до загрузки страницы, а meta читается уже во время разбора. На статическом хостинге нашу страницу можно встроить в чужой iframe.</li>
          <li>На настоящем сервере от кликджекинга защитились бы заголовками <code>Content-Security-Policy: frame-ancestors 'none'</code> и <code>X-Frame-Options: DENY</code>.</li>
          <li>CSP не защищает от ошибок в нашем собственном коде и не заменяет экранирование.</li>
        </ul>
      </SecurityNote>
    </>
  )
}
