import { useEffect, useState } from 'react'
import PasswordStrength from '../components/PasswordStrength.jsx'
import SecurityNote from '../components/SecurityNote.jsx'
import { BASE_LOCK_SECONDS, MAX_ATTEMPTS, PBKDF2_ITERATIONS, useAuth } from '../context/AuthContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { validateEmail, validateName } from '../lib/validation.js'

/** Текущее время, обновляется раз в секунду — для обратных отсчётов */
function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  return now
}

// ───────────── Регистрация: модуль 4 (стойкость пароля) ─────────────
function RegisterForm({ onDone }) {
  const { register } = useAuth()
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }))

  const validate = () => {
    const next = {}
    const nameError = validateName(values.name)
    if (nameError) next.name = nameError
    const emailError = validateEmail(values.email)
    if (emailError) next.email = emailError
    if (values.password.length < 8) next.password = 'Пароль — минимум 8 символов'
    else if (values.password.length > 128) next.password = 'Пароль — не длиннее 128 символов'
    if (values.confirm !== values.password) next.confirm = 'Пароли не совпадают'
    return next
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await register(values)
      // Пароль сразу стираем из состояния формы
      setValues({ name: '', email: '', password: '', confirm: '' })
      onDone(values.email)
    } catch (err) {
      setErrors({ email: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <h2>Регистрация</h2>
      <label className="field">
        <span>Имя</span>
        <input name="name" value={values.name} onChange={onChange} autoComplete="name" maxLength={80} />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </label>
      <label className="field">
        <span>Электронная почта</span>
        <input name="email" type="email" value={values.email} onChange={onChange} autoComplete="email" maxLength={120} />
        {errors.email && <span className="field-error">{errors.email}</span>}
      </label>
      <label className="field">
        <span>Пароль</span>
        <div className="input-with-btn">
          <input name="password" type={showPassword ? 'text' : 'password'} value={values.password} onChange={onChange} autoComplete="new-password" maxLength={128} />
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setShowPassword((s) => !s)}>
            {showPassword ? 'Скрыть' : 'Показать'}
          </button>
        </div>
        {errors.password && <span className="field-error">{errors.password}</span>}
      </label>

      <PasswordStrength password={values.password} userInputs={[values.name, values.email]} />

      <label className="field">
        <span>Повторите пароль</span>
        <input name="confirm" type={showPassword ? 'text' : 'password'} value={values.confirm} onChange={onChange} autoComplete="new-password" maxLength={128} />
        {errors.confirm && <span className="field-error">{errors.confirm}</span>}
      </label>

      <button className="btn btn-block" type="submit" disabled={busy}>{busy ? 'Хешируем пароль (PBKDF2)…' : 'Создать аккаунт'}</button>

      <SecurityNote title="Что происходит с паролем">
        <ul>
          <li>Пароль разбирается по шаблонам прямо в браузере и <strong>нигде не сохраняется</strong> — ни в localStorage, ни на сервере.</li>
          <li>Для входа в памяти вкладки хранится только хеш PBKDF2-SHA-256 ({PBKDF2_ITERATIONS.toLocaleString('ru-RU')} итераций) со случайной солью. После перезагрузки страницы аккаунт исчезает.</li>
          <li>Пароль никуда не отправляется — проверьте вкладку Network.</li>
        </ul>
      </SecurityNote>
    </form>
  )
}

// ───────────── Вход: модуль 9 (ограничение попыток) ─────────────
function LoginForm({ presetEmail }) {
  const { login, guard, journal, resetGuard } = useAuth()
  const [email, setEmail] = useState(presetEmail)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const now = useNow(guard.lockedUntil > 0)
  const lockLeft = Math.max(0, Math.ceil((guard.lockedUntil - now) / 1000))

  const onSubmit = async (e) => {
    e.preventDefault()
    if (validateEmail(email)) return setError(validateEmail(email))
    if (!password) return setError('Введите пароль')
    setBusy(true)
    setError('')
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <div className="stack">
      <form className="card form" onSubmit={onSubmit} noValidate>
        <h2>Вход</h2>
        <label className="field">
          <span>Электронная почта</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" maxLength={120} />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={128} />
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        {lockLeft > 0 && <p className="lock">🔒 Вход заблокирован ещё на {lockLeft} с</p>}
        <p className="muted small">Неудачных попыток подряд: {guard.failures} из {MAX_ATTEMPTS}</p>
        <button className="btn btn-block" type="submit" disabled={busy || lockLeft > 0}>{busy ? 'Проверяем…' : 'Войти'}</button>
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

// ───────────── Кабинет ─────────────
function Profile() {
  const { user, logout } = useAuth()

  return (
    <div className="stack">
      <section className="card">
        <h2>Здравствуйте, {user.name}!</h2>
        <p className="muted">{user.email}</p>
        <button className="btn" onClick={() => logout()}>Выйти</button>
      </section>

      <SecurityNote title="Где хранится вход">
        <p>
          Сессия хранится только в памяти вкладки (состояние React) — откройте Application → Local Storage, её там нет.
          После перезагрузки страницы вход и учебный аккаунт пропадают. В реальном приложении сессию хранят в cookie с
          флагами HttpOnly (недоступна JavaScript), Secure и SameSite, а проверяет её сервер.
        </p>
      </SecurityNote>
    </div>
  )
}

export default function AccountPage() {
  useDocumentTitle('Личный кабинет')
  const { user, logoutReason } = useAuth()
  const [tab, setTab] = useState('register')
  const [presetEmail, setPresetEmail] = useState('')

  if (user) return <Profile />

  return (
    <>
      <h1>Личный кабинет</h1>
      {logoutReason && <p className="note note-info" role="status">{logoutReason}</p>}
      <p className="muted">
        Имитация входа: аккаунты живут только в памяти этой вкладки. Сначала зарегистрируйтесь, затем войдите.
      </p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'register'} className={tab === 'register' ? 'tab active' : 'tab'} onClick={() => setTab('register')}>Регистрация</button>
        <button role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'tab active' : 'tab'} onClick={() => setTab('login')}>Вход</button>
      </div>
      {tab === 'register' ? (
        <RegisterForm onDone={(email) => { setPresetEmail(email); setTab('login') }} />
      ) : (
        <LoginForm key={presetEmail} presetEmail={presetEmail} />
      )}
    </>
  )
}
