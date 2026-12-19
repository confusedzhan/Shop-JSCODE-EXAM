import { useCallback, useRef } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { LiquidCheckout } from '../components/ui/liquid-glass-checkout.tsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { api } from '../lib/api.js'
import { randomHex } from '../lib/crypto.js'
import { formatPrice } from '../lib/format.js'
import { formatPhone, validateCheckout } from '../lib/validation.js'

const CITIES = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Павлодар', 'Усть-Каменогорск', 'Атырау']

/**
 * Оформление заказа. Форма — компонент LiquidCheckout (components/ui).
 * На сервер (POST /api/orders) уходят имя, телефон, город, id товаров с количеством и номер
 * тестовой карты. Цены сервер берёт из базы, а из номера карты сохраняет только 4 последние цифры.
 * Оплата — имитация. Без сервера (статическая копия) заказ, как раньше, никуда не отправляется.
 */
export default function CheckoutPage() {
  useDocumentTitle('Оформление заказа')
  const navigate = useNavigate()
  const { status, error, reload, source } = useProducts()
  const { user, status: authStatus } = useAuth()
  const { items, lines, count, total, clear } = useCart()
  const serverOrder = useRef(null)
  const online = source === 'api'

  // С сервером — настоящий запрос; ошибка (нет на складе, неверная карта) показывается в форме
  const onPay = useCallback(
    async (values) => {
      if (!online) return new Promise((resolve) => setTimeout(resolve, 900))
      serverOrder.current = await api('/orders', {
        method: 'POST',
        body: { name: values.name, phone: values.phone, city: values.city, card: values.number, items: items.map(({ id, qty }) => ({ id, qty })) },
      })
    },
    [online, items],
  )

  // После анимации успеха: очищаем корзину и переходим на страницу заказа
  const onDone = useCallback(
    (values) => {
      const saved = serverOrder.current
      const order = saved
        ? { id: saved.id, name: saved.name, phone: values.phone, count: saved.items.reduce((n, i) => n + i.qty, 0), total: saved.total, city: saved.city, saved: true }
        : { id: `SH-${randomHex(3).toUpperCase()}`, name: values.name, phone: values.phone, count, total, city: values.city }
      clear()
      if (saved) reload() // остатки на складе изменились
      navigate('/order/success', { replace: true, state: { order } })
    },
    [count, total, clear, navigate, reload],
  )

  if (status === 'loading' || (online && authStatus === 'loading')) return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
  if (online && !user && lines.length > 0) return <Navigate to="/account?next=/checkout" replace />
  if (lines.length === 0) {
    return (
      <EmptyState icon="🛒" title="Нечего оформлять — корзина пуста">
        <Link to="/" className="btn">В каталог</Link>
      </EmptyState>
    )
  }

  return (
    <>
      <h1>Оформление заказа</h1>
      <div className="checkout-layout">
        <div className="checkout-stage">
          <LiquidCheckout
            amount={total}
            merchant="Shyn · горное снаряжение"
            cities={CITIES}
            initialName={user?.name ?? ''}
            formatPhone={formatPhone}
            validate={validateCheckout}
            onPay={onPay}
            onDone={onDone}
          />
        </div>

        <aside className="card summary">
          <h2>Ваш заказ</h2>
          <ul className="summary-list">
            {lines.map(({ id, qty, product }) => (
              <li key={id}>
                <span>{product.title} × {qty}</span>
                <span>{formatPrice(product.price * qty)}</span>
              </li>
            ))}
          </ul>
          <p className="summary-row"><span>Самовывоз</span><span>бесплатно</span></p>
          <p className="summary-row total"><span>К оплате</span><strong>{formatPrice(total)}</strong></p>
          <p className="muted small">
            Тестовая карта: <code>4242 4242 4242 4242</code>, любой будущий срок и любой CVC. Не вводите настоящую карту.
          </p>
          <p className="muted small">
            {online
              ? 'Сервер проверит данные заново, пересчитает сумму по ценам из базы и спишет товар со склада.'
              : 'Сервер недоступен: заказ — имитация и никуда не отправляется.'}
          </p>
        </aside>
      </div>
    </>
  )
}
