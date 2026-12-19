import { Link, useLocation } from 'react-router-dom'
import { EmptyState } from '../components/StatusView.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { formatPrice } from '../lib/format.js'

export default function OrderSuccessPage() {
  useDocumentTitle('Заказ оформлен')
  // Данные заказа переданы через state навигации: они живут только в истории этой вкладки
  const order = useLocation().state?.order

  if (!order) {
    return (
      <EmptyState icon="🧾" title="Информации о заказе нет">
        <p className="muted">Свои заказы можно посмотреть в личном кабинете.</p>
        <Link to="/account" className="btn">Мои заказы</Link>
      </EmptyState>
    )
  }

  return (
    <div className="card success-card">
      <p className="status-icon" aria-hidden="true">🎉</p>
      <h1>Спасибо, {order.name}!</h1>
      <p>Заказ <strong className="mono">{order.id}</strong> оформлен{order.saved ? '' : ' (имитация)'}.</p>
      <dl className="kv">
        <dt>Товаров</dt><dd>{order.count}</dd>
        <dt>Сумма</dt><dd>{formatPrice(order.total)}</dd>
        <dt>Город</dt><dd>{order.city}</dd>
        <dt>Телефон</dt><dd>{order.phone}</dd>
        <dt>Получение</dt><dd>самовывоз</dd>
      </dl>
      <p className="muted small">
        {order.saved
          ? 'Заказ сохранён в базе данных. Оплата — имитация: из номера карты сервер сохранил только 4 последние цифры.'
          : 'Сервер недоступен: оплата и заказ — имитация, всё осталось в браузере.'}
      </p>
      <div className="buy-row">
        <Link to="/" className="btn">Продолжить покупки</Link>
        {order.saved && <Link to="/account" className="btn btn-ghost">Мои заказы</Link>}
      </div>
    </div>
  )
}
