import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ProductImage } from '../components/ProductCard.jsx'
import QuantityControl from '../components/QuantityControl.jsx'
import ReviewSection from '../components/ReviewSection.jsx'
import Stars from '../components/Stars.jsx'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { formatPrice } from '../lib/format.js'
import { safeUrl } from '../lib/url.js'

function BrandLink({ url }) {
  const href = safeUrl(url)
  if (!href) {
    return (
      <p className="blocked-link">
        🚫 Ссылка производителя скрыта: в данных недопустимый протокол (разрешены только http и https).
      </p>
    )
  }
  return (
    <p>
      <a href={href} target="_blank" rel="noopener noreferrer">Страница производителя ↗</a>
    </p>
  )
}

export default function ProductPage() {
  const { id } = useParams()
  const { status, error, reload, byId } = useProducts()
  const { addItem, items, limitFor } = useCart()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const product = byId.get(id)
  useDocumentTitle(product?.title ?? 'Товар')

  if (status === 'loading') return <Loading text="Загружаем товар…" />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
  if (!product) {
    return (
      <EmptyState icon="🤷" title="Товар не найден">
        <p className="muted">Возможно, его убрали из каталога.</p>
        <Link to="/" className="btn">В каталог</Link>
      </EmptyState>
    )
  }

  const inCart = items.find((i) => i.id === product.id)?.qty ?? 0
  const available = Math.max(limitFor(product.id) - inCart, 0)

  const add = () => {
    addItem(product.id, Math.min(qty, available))
    setQty(1)
    setAdded(true)
  }

  return (
    <>
      <nav className="breadcrumbs" aria-label="Навигация">
        <Link to="/">Каталог</Link> / <Link to={`/?category=${encodeURIComponent(product.category)}`}>{product.category}</Link> / <span>{product.title}</span>
      </nav>

      <article className="product">
        <ProductImage product={product} size="lg" />
        <div className="product-info">
          <p className="product-category">{product.category}</p>
          <h1>{product.title}</h1>
          <Stars value={product.rating} /> <span className="muted">{product.rating}</span>
          <p className="price price-lg">{formatPrice(product.price)}</p>
          <p>{product.description}</p>

          {Array.isArray(product.specs) && (
            <ul className="specs">
              {product.specs.map((s) => <li key={s}>{s}</li>)}
            </ul>
          )}

          {product.stock === 0 ? (
            <p className="tag tag-muted">Нет в наличии</p>
          ) : (
            <div className="buy">
              <p className="muted small">В наличии: {product.stock} шт.{inCart > 0 && ` · в корзине: ${inCart}`}</p>
              {available > 0 ? (
                <div className="buy-row">
                  <QuantityControl value={qty} max={available} onChange={(n) => setQty(Math.max(1, Math.min(n, available)))} />
                  <button className="btn" onClick={add}>Добавить в корзину</button>
                </div>
              ) : (
                <p className="muted">Вы добавили всё, что есть в наличии.</p>
              )}
              {added && (
                <p className="success" role="status">
                  ✓ Добавлено. <Link to="/cart">Перейти в корзину</Link>
                </p>
              )}
            </div>
          )}
          <BrandLink url={product.link} />
        </div>
      </article>

      <ReviewSection productId={product.id} />
    </>
  )
}
