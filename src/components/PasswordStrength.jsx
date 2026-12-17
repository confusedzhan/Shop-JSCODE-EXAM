import { useMemo } from 'react'
import { useFetchJson } from '../hooks/useFetchJson.js'
import { dataUrl } from '../lib/config.js'
import { analyzePassword, crackTime } from '../lib/password.js'

const ICONS = { ok: '✅', length: '📏', digits: '🔢' }

/**
 * Модуль B2, тема 4. Разбор пароля по шаблонам.
 * Пароль приходит пропсом из состояния формы и нигде не сохраняется.
 */
export default function PasswordStrength({ password, userInputs = [] }) {
  const { data } = useFetchJson(dataUrl('common-passwords.json'))
  const commonPasswords = useMemo(() => (Array.isArray(data) ? data.filter((p) => typeof p === 'string') : []), [data])
  // userInputs — новый массив на каждый рендер, поэтому сравниваем по содержимому
  const inputsKey = userInputs.join('\n')
  const result = useMemo(
    () => analyzePassword(password, { commonPasswords, userInputs: inputsKey.split('\n') }),
    [password, commonPasswords, inputsKey],
  )

  if (!password) return null

  return (
    <div className={`strength strength-${result.score}`} aria-live="polite">
      <div className="strength-bar" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={i <= result.score ? 'on' : ''} />)}
      </div>
      <p className="strength-label"><strong>{result.label}</strong></p>

      <div className="strength-grid">
        <div>
          <span className="muted small">Формальная энтропия</span>
          <strong>{result.formalBits.toFixed(0)} бит</strong>
          <span className="muted small">{result.length} симв. × log₂({result.pool})</span>
        </div>
        <div>
          <span className="muted small">С учётом шаблонов</span>
          <strong>{result.adjustedBits.toFixed(0)} бит</strong>
          <span className="muted small">так считает атакующий</span>
        </div>
        <div>
          <span className="muted small">Перебор онлайн (100/с)</span>
          <strong>{crackTime(result.adjustedBits, 100)}</strong>
        </div>
        <div>
          <span className="muted small">Утёк быстрый хеш (10¹⁰/с)</span>
          <strong>{crackTime(result.adjustedBits, 1e10)}</strong>
        </div>
      </div>

      <ul className="findings">
        {result.findings.map((f, i) => (
          <li key={`${f.type}-${i}`}>{ICONS[f.type] ?? '⚠️'} {f.text}</li>
        ))}
      </ul>
    </div>
  )
}
