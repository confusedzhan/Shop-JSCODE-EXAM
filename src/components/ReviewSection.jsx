import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useApi } from '../hooks/useApi.js'
import { useFetchJson } from '../hooks/useFetchJson.js'
import { api } from '../lib/api.js'
import Pagination from './Pagination.jsx'
import { dataUrl } from '../lib/config.js'
import { formatDate } from '../lib/format.js'
import { randomHex } from '../lib/crypto.js'
import { REVIEW_CONFIG, sanitizeReview } from '../lib/sanitize.js'
import { ErrorState, Loading } from './StatusView.jsx'
import Stars from './Stars.jsx'

/**
 * Единственное место магазина с dangerouslySetInnerHTML (кроме «Витрины XSS»).
 * HTML отзыва ВСЕГДА проходит через DOMPurify с белым списком тегов (см. lib/sanitize.js).
 * Обоснование — в README, раздел «Безопасность».
 */
function ReviewBody({ html }) {
  const clean = useMemo(() => sanitizeReview(html), [html])
  return <div className="review-body" dangerouslySetInnerHTML={{ __html: clean }} />
}

function ReviewItem({ review, showRaw }) {
  return (
    <li className="review">
      <div className="review-head">
        <strong>{review.author}</strong>
        <Stars value={review.rating} />
        <span className="muted small">{formatDate(review.date)}</span>
        {review.local && <span className="tag">только в этой вкладке</span>}
      </div>
      <ReviewBody html={review.html} />
      {showRaw && (
        <details className="raw">
          <summary>Исходный HTML (как пришёл из данных)</summary>
          <pre className="mono">{review.html}</pre>
        </details>
      )}
    </li>
  )
}

const EMPTY_FORM = { author: '', rating: 5, html: '' }

function ReviewForm({ onAdd, author: fixedAuthor }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const preview = useMemo(() => sanitizeReview(form.html), [form.html])

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    const author = fixedAuthor ?? form.author.trim()
    if (!author) next.author = 'Укажите имя'
    else if (author.length > 80) next.author = 'Не длиннее 80 символов'
    const text = form.html.trim()
    if (text.length < 10) next.html = 'Отзыв — не короче 10 символов'
    else if (text.length > 1000) next.html = 'Отзыв — не длиннее 1000 символов'
    setErrors(next)
    if (Object.keys(next).length) return
    setBusy(true)
    try {
      await onAdd({ author, rating: Number(form.rating), html: text })
      setForm(EMPTY_FORM)
    } catch (err) {
      setErrors(Object.keys(err.fields ?? {}).length ? err.fields : { html: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form review-form" onSubmit={submit} noValidate>
      <h3>Оставить отзыв</h3>
      <p className="muted small">
        Можно форматировать: {REVIEW_CONFIG.ALLOWED_TAGS.map((t) => `<${t}>`).join(' ')}. Всё остальное будет удалено.
      </p>
      <div className="form-row">
        {fixedAuthor ? (
          <p className="field"><span>Автор</span><strong>{fixedAuthor}</strong></p>
        ) : (
          <label className="field">
            <span>Имя</span>
            <input value={form.author} onChange={update('author')} maxLength={40} aria-invalid={Boolean(errors.author)} />
            {errors.author && <span className="field-error">{errors.author}</span>}
          </label>
        )}
        <label className="field field-small">
          <span>Оценка</span>
          <select value={form.rating} onChange={update('rating')}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Текст отзыва (HTML)</span>
        <textarea rows={4} value={form.html} onChange={update('html')} maxLength={1000}
          placeholder="<b>Отличный товар!</b> <img src=x onerror=alert(1)> — попробуйте вставить вредный код"
          aria-invalid={Boolean(errors.html)} />
        {errors.html && <span className="field-error">{errors.html}</span>}
      </label>
      {form.html && (
        <div className="preview">
          <p className="muted small">Предпросмотр после очистки DOMPurify:</p>
          <div className="review-body" dangerouslySetInnerHTML={{ __html: preview }} />
        </div>
      )}
      <button className="btn" type="submit" disabled={busy}>{busy ? 'Отправляем…' : 'Опубликовать'}</button>
      <p className="muted small">
        {fixedAuthor
          ? 'Отзыв сохранится в базе. Сервер дополнительно очистит HTML (sanitize-html), а при показе его ещё раз очистит DOMPurify.'
          : 'Сервер недоступен: отзыв никуда не отправляется и исчезнет после перезагрузки страницы.'}
      </p>
    </form>
  )
}

function ReviewsHeader({ showRaw, setShowRaw }) {
  return (
    <>
      <div className="section-head">
        <h2>Отзывы</h2>
        <label className="switch">
          <input type="checkbox" checked={showRaw} onChange={(e) => setShowRaw(e.target.checked)} />
          показать исходный HTML
        </label>
      </div>
      <p className="muted small">
        🛡️ Отзывы проходят через DOMPurify — в некоторых намеренно спрятан XSS, он обезвреживается.
      </p>
    </>
  )
}

/** Отзывы из базы: GET/POST /api/products/:id/reviews, с пагинацией. Писать могут только вошедшие */
function ApiReviews({ productId }) {
  const { user } = useAuth()
  const [page, setPage] = useState(1)
  const [showRaw, setShowRaw] = useState(false)
  const { status, data, error, reload } = useApi(`/products/${encodeURIComponent(productId)}/reviews`, { page, limit: 5 })

  const addReview = async ({ rating, html }) => {
    await api(`/products/${encodeURIComponent(productId)}/reviews`, { method: 'POST', body: { rating, html } })
    if (page !== 1) setPage(1)
    else reload()
  }

  return (
    <section className="section">
      <ReviewsHeader showRaw={showRaw} setShowRaw={setShowRaw} />
      {status === 'loading' && !data && <Loading text="Загружаем отзывы…" />}
      {status === 'error' && <ErrorState message={error} onRetry={reload} />}
      {data && data.total === 0 && <p className="muted">Отзывов пока нет — станьте первым.</p>}
      {data?.items.length > 0 && (
        <>
          <p className="muted small">Всего отзывов: {data.total}</p>
          <ul className="review-list">
            {data.items.map((r) => <ReviewItem key={r.id} review={r} showRaw={showRaw} />)}
          </ul>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
      {user ? (
        <ReviewForm onAdd={addReview} author={user.name} />
      ) : (
        <p className="card">
          <Link to={`/account?next=/product/${productId}`}>Войдите</Link>, чтобы оставить отзыв.
        </p>
      )}
    </section>
  )
}

export default function ReviewSection({ productId }) {
  const { source } = useProducts()
  return source === 'api' ? <ApiReviews productId={productId} /> : <StaticReviews productId={productId} />
}

/** Запасной режим без сервера: отзывы из public/data/reviews.json, новые — только в памяти вкладки */
function StaticReviews({ productId }) {
  const { status, data, error, reload } = useFetchJson(dataUrl('reviews.json'))
  const [localReviews, setLocalReviews] = useState([])
  const [showRaw, setShowRaw] = useState(false)

  const reviews = useMemo(() => {
    const loaded = Array.isArray(data)
      ? data.filter((r) => r && r.productId === productId && typeof r.html === 'string' && typeof r.author === 'string')
      : []
    return [...localReviews, ...loaded]
  }, [data, localReviews, productId])

  const addReview = (review) =>
    setLocalReviews((prev) => [{ ...review, id: `local-${randomHex(6)}`, date: new Date().toISOString(), local: true }, ...prev])

  return (
    <section className="section">
      <ReviewsHeader showRaw={showRaw} setShowRaw={setShowRaw} />

      {status === 'loading' && <Loading text="Загружаем отзывы…" />}
      {status === 'error' && <ErrorState message={error} onRetry={reload} />}
      {status === 'success' && reviews.length === 0 && <p className="muted">Отзывов пока нет — станьте первым.</p>}
      {reviews.length > 0 && (
        <ul className="review-list">
          {reviews.map((r) => <ReviewItem key={r.id} review={r} showRaw={showRaw} />)}
        </ul>
      )}
      <ReviewForm onAdd={addReview} />
    </section>
  )
}
