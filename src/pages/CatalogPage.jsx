import { useEffect, useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { EmptyState, ErrorState, Loading } from '../components/StatusView.jsx'
import { useProducts } from '../context/ProductsContext.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { pluralize } from '../lib/format.js'

const SORTS = {
  popular: { label: 'По рейтингу', fn: (a, b) => b.rating - a.rating },
  cheap: { label: 'Сначала дешевле', fn: (a, b) => a.price - b.price },
  expensive: { label: 'Сначала дороже', fn: (a, b) => b.price - a.price },
  name: { label: 'По названию', fn: (a, b) => a.title.localeCompare(b.title, 'ru') },
}

export default function CatalogPage() {
  useDocumentTitle('Каталог')
  const { status, error, reload, products, categories } = useProducts()

  // Фильтры живут в адресе (?q=&category=&sort=): ссылкой на подборку можно поделиться,
  // а кнопка «Назад» возвращает прежний фильтр
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'popular'
  const inStock = params.get('stock') === '1'

  const setParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const visible = useMemo(() => {
    const query = q.trim().toLowerCase()
    return products
      .filter((p) => !category || p.category === category)
      .filter((p) => !inStock || p.stock > 0)
      .filter((p) => !query || p.title.toLowerCase().includes(query) || p.description?.toLowerCase().includes(query))
      .sort(SORTS[sort].fn)
  }, [products, q, category, inStock, sort])

  // Переход из меню «Каталог» в шапке: сразу показываем товары, минуя заставку.
  // requestAnimationFrame — чтобы сработать после scrollTo(0, 0) в Layout
  const location = useLocation()
  useEffect(() => {
    if (!location.state?.scrollToCatalog) return
    const frame = requestAnimationFrame(() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }))
    return () => cancelAnimationFrame(frame)
  }, [location])

  // Кнопка заставки: плавно прокрутить к каталогу
  const scrollToCatalog = () => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })

  return (
    <>
      {/* Первый экран — только фон-фотография, каталог появляется при прокрутке */}
      <section className="intro" aria-label="Shyn — горное снаряжение">
        <button type="button" className="intro-hint" onClick={scrollToCatalog}>
          Смотреть каталог
          <span className="intro-arrow" aria-hidden="true">↓</span>
        </button>
      </section>

      <div id="catalog" className="catalog-content">
      <section className="hero">
        <div>
          <h1>Горное снаряжение</h1>
          <p>Для скал и склонов Тянь-Шаня: верёвки, обвязки, скальные туфли и страховка, а ещё лыжи, сноуборды и одежда для катания. Учебный магазин: оплата — имитация.</p>
        </div>
        <span className="hero-art" aria-hidden="true">🧗</span>
      </section>

      <div className="filters card">
        <label className="field grow">
          <span>Поиск</span>
          <input type="search" value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="Например, верёвка" maxLength={60} />
        </label>
        <label className="field">
          <span>Категория</span>
          <select value={category} onChange={(e) => setParam('category', e.target.value)}>
            <option value="">Все</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Сортировка</span>
          <select value={sort} onChange={(e) => setParam('sort', e.target.value === 'popular' ? '' : e.target.value)}>
            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
        </label>
        <label className="switch">
          <input type="checkbox" checked={inStock} onChange={(e) => setParam('stock', e.target.checked ? '1' : '')} />
          только в наличии
        </label>
      </div>

      {status === 'loading' && <Loading text="Загружаем каталог…" />}
      {status === 'error' && <ErrorState message={error} onRetry={reload} />}
      {status === 'success' && products.length === 0 && <EmptyState title="Каталог пуст" />}
      {status === 'success' && products.length > 0 && (
        <>
          <p className="muted">
            Найдено {visible.length} {pluralize(visible.length, ['товар', 'товара', 'товаров'])}
          </p>
          {visible.length === 0 ? (
            <EmptyState icon="🔍" title="Ничего не нашлось">
              <p className="muted">Попробуйте изменить запрос или сбросить фильтры.</p>
              <button className="btn" onClick={() => setParams({}, { replace: true })}>Сбросить фильтры</button>
            </EmptyState>
          ) : (
            <div className="grid">
              {visible.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </>
      )}
      </div>
    </>
  )
}
