import { useEffect, useState } from 'react'
import SecurityNote from '../../components/SecurityNote.jsx'
import { FormField } from '../../components/ui/form-field.tsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import {
  BASE_LOCK_SECONDS,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  MAX_ATTEMPTS,
  PBKDF2_ITERATIONS,
  useLoginSimulator,
} from '../../hooks/useLoginSimulator.js'
import { validateEmail } from '../../lib/validation.js'

/** Текущее время, обновляется раз в секунду — для обратного отсчёта блокировки */
function useNow(active) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    // Первый тик сразу: иначе до первой секунды отсчёт считается от времени открытия страницы
    const first = setTimeout(tick, 0)
    const timer = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [active])
  return now
}

/** Модуль 9: симулятор перебора — ограничение попыток входа на учебном аккаунте */
export default function BruteForceLabPage() {
  useDocumentTitle('Симулятор перебора')
  const { guard, journal, login, resetGuard } = useLoginSimulator()
  const [email, setEmail] = useState(DEMO_EMAIL)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const now = useNow(guard.lockedUntil > 0)
  const lockLeft = Math.max(0, Math.ceil((guard.lockedUntil - now) / 1000))

  const onSubmit = async (e) => {
    e.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) return setMessage({ tone: 'error', text: emailError })
    if (!password) return setMessage({ tone: 'error', text: 'Введите пароль' })
    setBusy(true)
    setMessage(null)
    try {
      await login(email, password)
      setMessage({ tone: 'ok', text: 'Пароль подошёл — вход выполнен. Счётчик неудачных попыток обнулён.' })
    } catch (err) {
      setMessage({ tone: 'error', text: err.message })
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <h1>Симулятор перебора</h1>
      <p className="lead">
        Попробуйте подобрать пароль учебного аккаунта <code>{DEMO_EMAIL}</code>. После {MAX_ATTEMPTS} неудачных попыток
        вход блокируется. Правильный пароль — <code>{DEMO_PASSWORD}</code>, чтобы проверить и успешный вход.
      </p>

      <form className="form card" onSubmit={onSubmit} noValidate>
        <FormField label="Электронная почта" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" maxLength={120} />
        <FormField label="Пароль" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" maxLength={128} placeholder="Угадайте пароль" />
        {message && (
          <p className={message.tone === 'ok' ? 'note note-info' : 'field-error'} role="alert">{message.text}</p>
        )}
        {lockLeft > 0 && <p className="lock">🔒 Вход заблокирован ещё на {lockLeft} с</p>}
        <p className="muted small">Неудачных попыток подряд: {guard.failures} из {MAX_ATTEMPTS}</p>
        <button className="btn btn-block" type="submit" disabled={busy || lockLeft > 0}>{busy ? 'Проверяем (PBKDF2)…' : 'Войти'}</button>
      </form>

      <section className="card">
        <div className="section-head">
          <h3>Журнал попыток входа</h3>
          <button className="btn btn-ghost btn-small" onClick={resetGuard}>Сбросить блокировку</button>
        </div>
        {journal.length === 0 ? (
          <p className="muted">Попыток пока не было.</p>
        ) : (
          <ul className="journal">
            {journal.map((j) => (
              <li key={j.id} className={`j-${j.result}`}>
                <span className="mono">{j.time.toLocaleTimeString('ru-RU')}</span>
                <span className="mono">{j.email}</span>
                <span>{j.note}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SecurityNote title="Как устроена проверка">
        <ul>
          <li>Пароль сравнивается через PBKDF2-SHA-256 ({PBKDF2_ITERATIONS.toLocaleString('ru-RU')} итераций) со случайной солью — открытым текстом он не сравнивается.</li>
          <li>Для чужой почты хеш тоже считается: по времени ответа нельзя понять, есть ли такой аккаунт. Сообщение об ошибке одинаковое.</li>
          <li>Ничего не сохраняется: журнал и счётчик живут только на этой странице.</li>
        </ul>
      </SecurityNote>

      <SecurityNote tone="warn" title="Почему блокировка в браузере обходится">
        <p>
          После {MAX_ATTEMPTS} неудачных попыток вход блокируется на {BASE_LOCK_SECONDS} с, каждая следующая блокировка вдвое длиннее.
          Но счётчик живёт в JavaScript этой вкладки: перезагрузка страницы, другой браузер, кнопка «Сбросить» или прямой запрос
          к серверу в обход интерфейса его обнуляют. Настоящее ограничение попыток делает <strong>сервер</strong>: по аккаунту и
          IP, с задержками, CAPTCHA и уведомлением владельца.
        </p>
      </SecurityNote>
    </div>
  )
}
