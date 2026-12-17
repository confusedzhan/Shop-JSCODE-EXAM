import { useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { LiquidCheckout } from '../components/ui/liquid-glass-checkout.tsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { randomHex } from '../lib/crypto.js'
import { formatPrice } from '../lib/format.js'
import { formatPhone, validateCheckout } from '../lib/validation.js'

const CITIES = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Павлодар', 'Усть-Каменогорск', 'Атырау']

/**
 * Оформление заказа. Форма — компонент LiquidCheckout (components/ui).
 * Данные формы живут только в его состоянии: в localStorage не сохраняются
 * и никуда не отправляются (проверьте вкладку Network). Оплата — имитация.
 * Проверка в браузере — только подсказка: настоящий сервер обязан проверить всё заново.
 */
export default function CheckoutPage() {
  useDocumentTitle('Оформление заказа')
  const navigate = useNavigate()
  const { status, error, reload } = useProducts()
  const { lines, count, total, clear } = useCart()
  const { user } = useAuth()

  // Имитация оплаты: никакого запроса на сервер нет
  const onPay = useCallback(() => new Promise((resolve) => setTimeout(resolve, 900)), [])

  // После анимации успеха: очищаем корзину и переходим на страницу заказа
  const onDone = useCallback(
    (values) => {
      const order = { id: `QG-${randomHex(3).toUpperCase()}`, name: values.name, phone: values.phone, count, total, city: values.city }
      clear()
      navigate('/order/success', { replace: true, state: { order } })
    },
    [count, total, clear, navigate],
  )

  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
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
            merchant="Shyn · снаряжение для скалолазания"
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
          <p className="muted small">Проверка формы в браузере — только подсказка. Настоящий сервер обязан проверить данные заново.</p>
        </aside>
      </div>
    </>
  )
}
