import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Pagination from '../components/Pagination.jsx'
import SecurityNote from '../components/SecurityNote.jsx'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useApi } from '../hooks/useApi.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { formatDate, formatPrice } from '../lib/format.js'
import { ORDER_STATUS } from '../lib/orders.js'
import { validateEmail, validateName } from '../lib/validation.js'


/** Куда вернуться после входа: только внутренние пути вида /checkout (не //evil.com и не http://…) */
function safeNext(next) {
  return typeof next === 'string' && /^\/[\w/-]*$/.test(next) ? next : '/account'
}

function PasswordField({ name, value, onChange, autoComplete, show }) {
  return <input name={name} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} maxLength={72} />
}

// ───────────── Регистрация ─────────────
function RegisterForm({ onDone }) {
  const { register } = useAuth()
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

  const onChange = (e) => {
    const { name, value } = e.target
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((errs) => (errs[name] || errs.form ? { ...errs, [name]: undefined, form: undefined } : errs))
  }

  // Проверка в браузере — для удобства. Сервер проверяет всё заново (server/src/lib/schemas.js)
  const validate = () => {
    const next = {}
    const nameError = validateName(values.name)
    if (nameError) next.name = nameError
    const emailError = validateEmail(values.email)
    if (emailError) next.email = emailError
    if (values.password.length < 8) next.password = 'Пароль — минимум 8 символов'
    else if (values.password.length > 72) next.password = 'Пароль — не длиннее 72 символов'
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
      await register({ name: values.name.trim(), email: values.email.trim(), password: values.password })
      setValues({ name: '', email: '', password: '', confirm: '' })
      onDone()
    } catch (err) {
      setErrors(Object.keys(err.fields ?? {}).length ? err.fields : { form: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <h2>Регистрация</h2>
      <label className="field">
        <span>Имя</span>
        <input name="name" value={values.name} onChange={onChange} autoComplete="name" maxLength={80} aria-invalid={Boolean(errors.name)} />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </label>
      <label className="field">
        <span>Электронная почта</span>
        <input name="email" type="email" value={values.email} onChange={onChange} autoComplete="email" maxLength={120} aria-invalid={Boolean(errors.email)} />
        {errors.email && <span className="field-error">{errors.email}</span>}
      </label>
      <label className="field">
        <span>Пароль (минимум 8 символов)</span>
        <div className="input-with-btn">
          <PasswordField name="password" value={values.password} onChange={onChange} autoComplete="new-password" show={show} />
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setShow((s) => !s)}>{show ? 'Скрыть' : 'Показать'}</button>
        </div>
        {errors.password && <span className="field-error">{errors.password}</span>}
      </label>
      <label className="field">
        <span>Повторите пароль</span>
        <PasswordField name="confirm" value={values.confirm} onChange={onChange} autoComplete="new-password" show={show} />
        {errors.confirm && <span className="field-error">{errors.confirm}</span>}
      </label>
      {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
      <button className="btn btn-block" type="submit" disabled={busy}>{busy ? 'Создаём аккаунт…' : 'Создать аккаунт'}</button>

      <SecurityNote title="Что происходит с паролем">
        <ul>
          <li>Пароль уходит на сервер по HTTPS и сразу хешируется <strong>bcrypt</strong> (с солью). В базе MySQL — только хеш.</li>
          <li>После входа сервер ставит httpOnly-cookie с JWT: JavaScript страницы не может её прочитать, поэтому XSS не украдёт сессию.</li>
          <li>Каждый изменяющий запрос несёт CSRF-токен, а попытки входа ограничены по IP.</li>
        </ul>
      </SecurityNote>
    </form>
  )
}

// ───────────── Вход ─────────────
function LoginForm({ onDone }) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) return setError(emailError)
    if (!password) return setError('Введите пароль')
    setBusy(true)
    setError('')
    try {
      await login(email.trim(), password)
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <h2>Вход</h2>
      <label className="field">
        <span>Электронная почта</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" maxLength={120} />
      </label>
      <label className="field">
        <span>Пароль</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={72} />
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="btn btn-block" type="submit" disabled={busy}>{busy ? 'Проверяем…' : 'Войти'}</button>
    </form>
  )
}

// ───────────── Мои заказы ─────────────
function MyOrders() {
  const [page, setPage] = useState(1)
  const { status, data, error, reload } = useApi('/orders/my', { page, limit: 5 })

  if (status === 'loading' && !data) return <Loading text="Загружаем заказы…" />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
  if (!data?.items.length) {
    return (
      <EmptyState icon="🧾" title="Заказов пока нет">
        <Link to="/" className="btn">В каталог</Link>
      </EmptyState>
    )
  }
  return (
    <>
      <ul className="order-list">
        {data.items.map((o) => (
          <li key={o.id} className="card order">
            <div className="section-head">
              <strong className="mono">{o.id}</strong>
              <span className={o.status === 'cancelled' ? 'tag tag-danger' : 'tag tag-ok'}>{ORDER_STATUS[o.status]}</span>
            </div>
            <p className="muted small">{formatDate(o.createdAt)} · {o.city} · карта •••• {o.cardLast4}</p>
            <ul className="summary-list">
              {o.items.map((i) => (
                <li key={i.id}><span>{i.title} × {i.qty}</span><span>{formatPrice(i.price * i.qty)}</span></li>
              ))}
            </ul>
            <p className="summary-row total"><span>Итого</span><strong>{formatPrice(o.total)}</strong></p>
          </li>
        ))}
      </ul>
      <Pagination page={data.page} pages={data.pages} onChange={setPage} />
    </>
  )
}

function Profile() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const onLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }
  return (
    <div className="stack">
      <section className="card">
        <div className="section-head">
          <h2>Здравствуйте, {user.name}!</h2>
          <button className="btn btn-ghost btn-small" onClick={onLogout}>Выйти</button>
        </div>
        <dl className="kv">
          <dt>Почта</dt><dd>{user.email}</dd>
          <dt>Роль</dt><dd>{isAdmin ? 'администратор' : 'покупатель'}</dd>
          <dt>С нами с</dt><dd>{formatDate(user.createdAt)}</dd>
        </dl>
        {isAdmin && <Link to="/admin" className="btn btn-small">Открыть админ-панель</Link>}
      </section>
      <section className="section">
        <h2>Мои заказы</h2>
        <MyOrders />
      </section>
    </div>
  )
}

export default function AccountPage() {
  const { user, status } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [tab, setTab] = useState(params.get('tab') === 'register' ? 'register' : 'login')
  useDocumentTitle(user ? 'Личный кабинет' : tab === 'register' ? 'Регистрация' : 'Вход')

  if (status === 'loading') return <Loading text="Проверяем вход…" />
  if (status === 'offline') {
    return (
      <EmptyState icon="🔌" title="Сервер недоступен">
        <p className="muted">Вход и регистрация работают только вместе с API (папка server/). Запустите его и обновите страницу.</p>
      </EmptyState>
    )
  }
  if (user) return <Profile />

  const onDone = () => navigate(safeNext(params.get('next')), { replace: true })

  return (
    <div className="auth-layout">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'tab active' : 'tab'} onClick={() => setTab('login')}>Вход</button>
        <button type="button" role="tab" aria-selected={tab === 'register'} className={tab === 'register' ? 'tab active' : 'tab'} onClick={() => setTab('register')}>Регистрация</button>
      </div>
      {params.get('next') && <p className="muted">Чтобы продолжить, войдите или создайте аккаунт.</p>}
      {tab === 'login' ? <LoginForm onDone={onDone} /> : <RegisterForm onDone={onDone} />}
    </div>
  )
}
