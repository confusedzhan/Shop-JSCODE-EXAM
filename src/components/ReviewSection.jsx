import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFetchJson } from '../hooks/useFetchJson.js'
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

function ReviewForm({ onAdd }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const preview = useMemo(() => sanitizeReview(form.html), [form.html])

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const submit = (e) => {
    e.preventDefault()
    const next = {}
    const author = form.author.trim()
    if (!author) next.author = 'Укажите имя'
    else if (author.length > 40) next.author = 'Не длиннее 40 символов'
    const text = form.html.trim()
    if (text.length < 10) next.html = 'Отзыв — не короче 10 символов'
    else if (text.length > 1000) next.html = 'Отзыв — не длиннее 1000 символов'
    setErrors(next)
    if (Object.keys(next).length) return
    onAdd({ author, rating: Number(form.rating), html: text })
    setForm(EMPTY_FORM)
  }

  return (
    <form className="card form review-form" onSubmit={submit} noValidate>
      <h3>Оставить отзыв</h3>
      <p className="muted small">
        Можно форматировать: {REVIEW_CONFIG.ALLOWED_TAGS.map((t) => `<${t}>`).join(' ')}. Всё остальное будет удалено.
      </p>
      <div className="form-row">
        <label className="field">
          <span>Имя</span>
          <input value={form.author} onChange={update('author')} maxLength={40} aria-invalid={Boolean(errors.author)} />
          {errors.author && <span className="field-error">{errors.author}</span>}
        </label>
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
      <button className="btn" type="submit">Опубликовать</button>
      <p className="muted small">Отзыв никуда не отправляется и исчезнет после перезагрузки страницы.</p>
    </form>
  )
}

export default function ReviewSection({ productId }) {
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
      <div className="section-head">
        <h2>Отзывы</h2>
        <label className="switch">
          <input type="checkbox" checked={showRaw} onChange={(e) => setShowRaw(e.target.checked)} />
          показать исходный HTML
        </label>
      </div>
      <p className="muted small">
        🛡️ Отзывы проходят через DOMPurify — в некоторых намеренно спрятан XSS. Подробнее: <Link to="/security/xss">Витрина XSS</Link>.
      </p>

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
