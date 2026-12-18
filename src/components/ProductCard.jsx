import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { formatPrice } from '../lib/format.js'
import Stars from './Stars.jsx'

/**
 * Путь к фото товара. Из данных принимается только вид products/<имя>.webp,
 * поэтому подменённый products.json не подсунет внешний адрес или javascript:.
 * Сами файлы лежат в public/products/ (CSP img-src 'self' пускает только свои картинки).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function productImageSrc(product) {
  return /^products\/[a-z0-9-]+\.webp$/.test(product?.image ?? '') ? `${import.meta.env.BASE_URL}${product.image}` : null
}

/** Фото товара; если файла нет или он не загрузился — прежний эмодзи на цветном фоне */
export function ProductThumb({ product, className }) {
  const src = productImageSrc(product)
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <span className={className}>{product.icon || '📦'}</span>
  return <img className={className} src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
}

export function ProductImage({ product, size = 'md' }) {
  // Цвет из данных проверяется по формату: в style попадает только #rrggbb
  const color = /^#[0-9a-f]{6}$/i.test(product.color ?? '') ? product.color : '#0f766e'
  return (
    <div className={`product-image product-image-${size}`} style={{ '--tone': color }} aria-hidden="true">
      <ProductThumb product={product} />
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
