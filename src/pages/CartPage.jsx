import { Link } from 'react-router-dom'
import { ProductImage } from '../components/ProductCard.jsx'
import QuantityControl from '../components/QuantityControl.jsx'
import SecurityNote from '../components/SecurityNote.jsx'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { formatPrice, pluralize } from '../lib/format.js'

export default function CartPage() {
  useDocumentTitle('Корзина')
  const { status, error, reload } = useProducts()
  const { lines, count, total, setQty, removeItem, clear, limitFor } = useCart()

  if (status === 'loading') return <Loading text="Загружаем корзину…" />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />

  if (lines.length === 0) {
    return (
      <EmptyState icon="🛒" title="Корзина пуста">
        <p className="muted">Добавьте товары из каталога.</p>
        <Link to="/" className="btn">В каталог</Link>
      </EmptyState>
    )
  }

  return (
    <>
      <h1>Корзина</h1>
      <div className="cart-layout">
        <ul className="cart-list">
          {lines.map(({ id, qty, product }) => (
            <li key={id} className="card cart-item">
              <ProductImage product={product} size="sm" />
              <div className="cart-item-info">
                <Link to={`/product/${encodeURIComponent(id)}`}><strong>{product.title}</strong></Link>
                <span className="muted small">{formatPrice(product.price)} за шт.</span>
              </div>
              <QuantityControl value={qty} max={limitFor(id)} onChange={(n) => setQty(id, n)} label={`Количество: ${product.title}`} />
              <span className="price">{formatPrice(product.price * qty)}</span>
              <button className="icon-btn" onClick={() => removeItem(id)} aria-label={`Удалить ${product.title}`}>🗑️</button>
            </li>
          ))}
        </ul>

        <aside className="card summary">
          <h2>Итого</h2>
          <p className="summary-row">
            <span>{count} {pluralize(count, ['товар', 'товара', 'товаров'])}</span>
            <strong className="price-lg">{formatPrice(total)}</strong>
          </p>
          <p className="muted small">Доставка рассчитывается при оформлении.</p>
          <Link to="/checkout" className="btn btn-block">Оформить заказ</Link>
          <button className="btn btn-ghost btn-block" onClick={clear}>Очистить корзину</button>
        </aside>
      </div>

      <SecurityNote title="Почему цену нельзя подделать">
        <p>
          В localStorage (ключ <code>shyn.cart.v1</code>) хранятся только id товара и количество. Цена и сумма каждый раз
          пересчитываются из каталога. Если дописать в хранилище цену или испортить JSON, магазин это проигнорирует или
          сбросит корзину. На настоящем сервере сумму заказа обязан пересчитать сервер.
        </p>
      </SecurityNote>
    </>
  )
}
