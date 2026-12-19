import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Pagination from '../../components/Pagination.jsx'
import { EmptyState, ErrorState, Loading } from '../../components/StatusView.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useProducts } from '../../context/ProductsContext.jsx'
import { useApi } from '../../hooks/useApi.js'
import { useDebounced } from '../../hooks/useDebounced.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { api } from '../../lib/api.js'
import { formatPrice } from '../../lib/format.js'
import { ORDER_STATUS } from '../../lib/orders.js'
import ProductForm from './ProductForm.jsx'

const TABS = { stats: 'Сводка', products: 'Товары', orders: 'Заказы', users: 'Пользователи', audit: 'Журнал' }
const formatDateTime = (iso) => new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })

function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className="field grow">
      <span>Поиск</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={60} />
    </label>
  )
}

function useList(path, extra = {}) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const debounced = useDebounced(q.trim(), 300)
  const res = useApi(path, { q: debounced, page, limit: 15, ...extra })
  const search = (v) => {
    setQ(v)
    setPage(1)
  }
  return { q, search, page, setPage, ...res }
}

function ListStatus({ status, data, error, reload, children }) {
  if (status === 'loading' && !data) return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
  if (!data?.items.length) return <EmptyState icon="🔍" title="Ничего не найдено" />
  return children
}

// ───── Сводка ─────
function Stats() {
  const { status, data, error, reload } = useApi('/admin/stats')
  if (status === 'loading') return <Loading />
  if (status === 'error') return <ErrorState message={error} onRetry={reload} />
  const tiles = [
    ['Пользователи', data.users],
    ['Товары', data.products],
    ['Нет в наличии', data.outOfStock],
    ['Заказы', data.orders],
    ['Выручка', formatPrice(data.revenue)],
  ]
  return (
    <div className="stack">
      <div className="stat-grid">
        {tiles.map(([label, value]) => (
          <div key={label} className="card stat">
            <span className="muted small">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="card">
        <h3>Топ продаж</h3>
        {data.topProducts.length === 0 ? <p className="muted">Продаж пока нет.</p> : (
          <ol>{data.topProducts.map((p) => <li key={p.id}>{p.title} — {p.qty} шт.</li>)}</ol>
        )}
      </section>
    </div>
  )
}

// ───── Товары (CRUD) ─────
function Products() {
  const { reload: reloadCatalog } = useProducts()
  const [sort, setSort] = useState('new')
  const list = useList('/products', { sort })
  const [editing, setEditing] = useState(null) // null — список, {} — новый, товар — правка
  const [message, setMessage] = useState('')

  const afterChange = (text) => {
    setMessage(text)
    setEditing(null)
    list.reload()
    reloadCatalog()
  }

  const remove = async (p) => {
    if (!window.confirm(`Удалить «${p.title}»?`)) return
    try {
      const res = await api(`/products/${encodeURIComponent(p.id)}`, { method: 'DELETE' })
      afterChange(res?.message ?? `Товар ${p.id} удалён`)
    } catch (err) {
      setMessage(err.message)
    }
  }

  if (editing) {
    return <ProductForm product={editing.id ? editing : null} onCancel={() => setEditing(null)} onSaved={(p) => afterChange(`Сохранено: ${p.title}`)} />
  }

  return (
    <div className="stack">
      <div className="filters card">
        <SearchBox value={list.q} onChange={list.search} placeholder="Название, описание, категория" />
        <label className="field">
          <span>Сортировка</span>
          <select value={sort} onChange={(e) => { setSort(e.target.value); list.setPage(1) }}>
            <option value="new">Сначала новые</option>
            <option value="name">По названию</option>
            <option value="cheap">Сначала дешевле</option>
            <option value="expensive">Сначала дороже</option>
            <option value="popular">По рейтингу</option>
          </select>
        </label>
        <button className="btn" onClick={() => setEditing({})}>+ Добавить товар</button>
      </div>
      {message && <p className="tag" role="status">{message}</p>}
      <ListStatus {...list}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Артикул</th><th>Название</th><th>Категория</th><th>Цена</th><th>Остаток</th><th /></tr></thead>
            <tbody>
              {list.data?.items.map((p) => (
                <tr key={p.id}>
                  <td className="mono">{p.id}</td>
                  <td><Link to={`/product/${p.id}`}>{p.title}</Link></td>
                  <td>{p.category}</td>
                  <td>{formatPrice(p.price)}</td>
                  <td>{p.stock === 0 ? <span className="tag tag-danger">нет</span> : p.stock}</td>
                  <td className="actions">
                    <button className="btn btn-ghost btn-small" onClick={() => setEditing(p)}>Изменить</button>
                    <button className="btn btn-danger-outline btn-small" onClick={() => remove(p)}>Удалить</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={list.data?.page ?? 1} pages={list.data?.pages ?? 1} onChange={list.setPage} />
      </ListStatus>
    </div>
  )
}

// ───── Заказы ─────
function Orders() {
  const { reload: reloadCatalog } = useProducts()
  const [status, setStatus] = useState('')
  const list = useList('/admin/orders', { status })
  const [error, setError] = useState('')

  const change = async (order, next) => {
    setError('')
    try {
      await api(`/admin/orders/${order.id}`, { method: 'PATCH', body: { status: next } })
      list.reload()
      if (next === 'cancelled') reloadCatalog()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="stack">
      <div className="filters card">
        <SearchBox value={list.q} onChange={list.search} placeholder="Номер заказа, имя или почта" />
        <label className="field">
          <span>Статус</span>
          <select value={status} onChange={(e) => { setStatus(e.target.value); list.setPage(1) }}>
            <option value="">Все</option>
            {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ListStatus {...list}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Номер</th><th>Дата</th><th>Покупатель</th><th>Товары</th><th>Сумма</th><th>Статус</th></tr></thead>
            <tbody>
              {list.data?.items.map((o) => (
                <tr key={o.id}>
                  <td className="mono">{o.id}</td>
                  <td>{formatDateTime(o.createdAt)}</td>
                  <td>{o.name}<br /><span className="muted small">{o.user?.email} · {o.city}</span></td>
                  <td className="small">{o.items.map((i) => `${i.title} × ${i.qty}`).join(', ')}</td>
                  <td>{formatPrice(o.total)}</td>
                  <td>
                    <select value={o.status} onChange={(e) => change(o, e.target.value)} disabled={o.status === 'cancelled'} aria-label={`Статус заказа ${o.id}`}>
                      {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={list.data?.page ?? 1} pages={list.data?.pages ?? 1} onChange={list.setPage} />
      </ListStatus>
    </div>
  )
}

// ───── Пользователи ─────
function Users() {
  const { user: me } = useAuth()
  const list = useList('/admin/users')
  const [error, setError] = useState('')

  const setRole = async (u, role) => {
    setError('')
    try {
      await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { role } })
      list.reload()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="stack">
      <div className="filters card">
        <SearchBox value={list.q} onChange={list.search} placeholder="Имя или почта" />
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ListStatus {...list}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>ID</th><th>Имя</th><th>Почта</th><th>Заказов</th><th>Регистрация</th><th>Роль</th></tr></thead>
            <tbody>
              {list.data?.items.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.orders}</td>
                  <td>{formatDateTime(u.createdAt)}</td>
                  <td>
                    <select value={u.role} disabled={u.id === me.id} onChange={(e) => setRole(u, e.target.value)} aria-label={`Роль ${u.email}`}>
                      <option value="user">покупатель</option>
                      <option value="admin">администратор</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={list.data?.page ?? 1} pages={list.data?.pages ?? 1} onChange={list.setPage} />
      </ListStatus>
    </div>
  )
}

// ───── Журнал действий ─────
function Audit() {
  const list = useList('/admin/audit')
  return (
    <div className="stack">
      <div className="filters card">
        <SearchBox value={list.q} onChange={list.search} placeholder="Действие (login_failed, order_created…) или почта" />
      </div>
      <ListStatus {...list}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Время</th><th>Действие</th><th>Пользователь</th><th>IP</th><th>Подробности</th></tr></thead>
            <tbody>
              {list.data?.items.map((a) => (
                <tr key={a.id} className={a.action === 'login_failed' ? 'row-warn' : undefined}>
                  <td>{formatDateTime(a.createdAt)}</td>
                  <td className="mono">{a.action}</td>
                  <td>{a.email ?? '—'}</td>
                  <td className="mono small">{a.ip}</td>
                  <td className="mono small">{a.details ? JSON.stringify(a.details) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={list.data?.page ?? 1} pages={list.data?.pages ?? 1} onChange={list.setPage} />
      </ListStatus>
    </div>
  )
}

export default function AdminPage() {
  useDocumentTitle('Админ-панель')
  const { user, isAdmin, status } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'stats'

  if (status === 'loading') return <Loading />
  if (!user) {
    return (
      <EmptyState icon="🔒" title="Нужно войти">
        <Link to="/account?next=/admin" className="btn">Войти</Link>
      </EmptyState>
    )
  }
  // Скрытие страницы — только удобство. Настоящая защита — проверка роли на сервере (403)
  if (!isAdmin) return <EmptyState icon="⛔" title="Доступ только для администратора" />

  return (
    <>
      <h1>Админ-панель</h1>
      <div className="tabs admin-tabs" role="tablist">
        {Object.entries(TABS).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'tab active' : 'tab'} onClick={() => setParams({ tab: key }, { replace: true })}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'stats' && <Stats />}
      {tab === 'products' && <Products />}
      {tab === 'orders' && <Orders />}
      {tab === 'users' && <Users />}
      {tab === 'audit' && <Audit />}
    </>
  )
}
