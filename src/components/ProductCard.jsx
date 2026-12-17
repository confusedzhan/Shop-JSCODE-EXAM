import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { formatPrice } from '../lib/format.js'
import Stars from './Stars.jsx'

export function ProductImage({ product, size = 'md' }) {
  // Цвет из данных проверяется по формату: в style попадает только #rrggbb
  const color = /^#[0-9a-f]{6}$/i.test(product.color ?? '') ? product.color : '#0f766e'
  return (
    <div className={`product-image product-image-${size}`} style={{ '--tone': color }} aria-hidden="true">
      <span>{product.icon || '📦'}</span>
    </div>
  )
}

export default function ProductCard({ product }) {
  const { addItem, items, limitFor } = useCart()
  const inCart = items.find((i) => i.id === product.id)?.qty ?? 0
  const soldOut = product.stock === 0
  const atLimit = inCart >= limitFor(product.id)

  return (
    <article className="card product-card">
      <Link to={`/product/${encodeURIComponent(product.id)}`} className="product-card-link">
        <ProductImage product={product} />
        <div className="product-card-body">
          <p className="product-category">{product.category}</p>
          <h3 className="product-title">{product.title}</h3>
          <Stars value={product.rating} />
        </div>
      </Link>
      <div className="product-card-footer">
        <span className="price">{formatPrice(product.price)}</span>
        {soldOut ? (
          <span className="tag tag-muted">Нет в наличии</span>
        ) : (
          <button className="btn btn-small" onClick={() => addItem(product.id)} disabled={atLimit}>
            {inCart ? `В корзине: ${inCart}` : 'В корзину'}
          </button>
        )}
      </div>
    </article>
  )
}
