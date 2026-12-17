import { useMemo, useState } from 'react'
import SecurityNote from '../../components/SecurityNote.jsx'
import { EmptyState, ErrorState, Loading } from '../../components/StatusView.jsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useFetchJson } from '../../hooks/useFetchJson.js'
import { dataUrl } from '../../lib/config.js'
import { DEFAULT_CONFIG, REVIEW_CONFIG, isNeutralized, sanitizeWith } from '../../lib/sanitize.js'

const CONFIGS = {
  review: { label: 'Отзывы магазина (белый список тегов)', config: REVIEW_CONFIG },
  default: { label: 'DOMPurify по умолчанию', config: DEFAULT_CONFIG },
}

export default function XssLabPage() {
  useDocumentTitle('Витрина XSS')
  const { status, data, error, reload } = useFetchJson(dataUrl('xss-payloads.json'))
  const [configKey, setConfigKey] = useState('review')
  const [custom, setCustom] = useState('<b>Жирный</b> <img src=x onerror=alert(1)> <a href="javascript:alert(1)">ссылка</a>')

  const rows = useMemo(() => {
    if (!Array.isArray(data)) return []
    return data
      .filter((p) => p && typeof p.payload === 'string')
      .map((p) => {
        const clean = sanitizeWith(p.payload, CONFIGS[configKey].config)
        return { ...p, clean, safe: isNeutralized(clean) }
      })
  }, [data, configKey])

  const allSafe = rows.length > 0 && rows.every((r) => r.safe)
  const customClean = useMemo(() => sanitizeWith(custom, CONFIGS[configKey].config), [custom, configKey])

  return (
    <>
      <h1>Витрина XSS: как магазин обезвреживает отзывы</h1>
      <p className="lead">
        Отзывы о товарах можно форматировать, поэтому их HTML выводится через <code>dangerouslySetInnerHTML</code> — но
        только после очистки DOMPurify. Ниже набор вредных строк из тестового JSON и результат очистки.
      </p>

      <div className="card form">
        <label className="field">
          <span>Настройка DOMPurify</span>
          <select value={configKey} onChange={(e) => setConfigKey(e.target.value)}>
            {Object.entries(CONFIGS).map(([k, c]) => <option key={k} value={k}>{c.label}</option>)}
          </select>
        </label>
        <p className="muted small mono break">{JSON.stringify(CONFIGS[configKey].config)}</p>
      </div>

      <section className="section">
        <h2>Своя строка</h2>
        <label className="field">
          <span>HTML для проверки</span>
          <textarea rows={3} value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={2000} spellCheck={false} />
        </label>
        <div className="xss-compare">
          <div>
            <p className="muted small">После очистки (код)</p>
            <pre className="mono">{customClean || '(пусто)'}</pre>
          </div>
          <div>
            <p className="muted small">После очистки (как увидит покупатель)</p>
            <div className="review-body" dangerouslySetInnerHTML={{ __html: customClean }} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Тестовый набор</h2>
          {rows.length > 0 && (
            <span className={allSafe ? 'tag tag-ok' : 'tag tag-danger'}>
              {allSafe ? `✅ Обезврежено ${rows.length} из ${rows.length}` : '⛔ Есть опасный результат'}
            </span>
          )}
        </div>
        {status === 'loading' && <Loading />}
        {status === 'error' && <ErrorState message={error} onRetry={reload} />}
        {status === 'success' && rows.length === 0 && <EmptyState title="Набор пуст" />}
        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="table xss-table">
              <thead><tr><th>Атака</th><th>Было (как текст)</th><th>Стало</th><th>Итог</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td><code className="break">{r.payload}</code></td>
                    <td><code className="break">{r.clean || '(пусто)'}</code></td>
                    <td>{r.safe ? '✅ обезврежено' : '⛔ опасно'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SecurityNote title="Что важно понимать">
        <ul>
          <li>React сам экранирует <code>{'{текст}'}</code> — поэтому весь остальной магазин выводит данные только так.</li>
          <li>Но React не проверяет смысл URL: <code>javascript:</code> в href остаётся рабочей ссылкой. Поэтому ссылки проходят через белый список протоколов.</li>
          <li>Вторая линия обороны — CSP без <code>'unsafe-inline'</code>: даже если вредный скрипт попадёт на страницу, браузер его не выполнит.</li>
          <li>Ограничение: защита в браузере. Настоящий сервер должен очищать и хранить отзывы сам, а не доверять клиенту.</li>
        </ul>
      </SecurityNote>
    </>
  )
}
