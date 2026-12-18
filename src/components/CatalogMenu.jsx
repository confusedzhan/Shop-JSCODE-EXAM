import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LayoutGrid, Menu, X } from 'lucide-react'
import { useProducts } from '../context/ProductsContext.jsx'
import { formatPrice, pluralize } from '../lib/format.js'
import { ProductThumb } from './ProductCard.jsx'
import './catalog-menu.css'

/**
 * Кнопка «Каталог» в шапке и выпадающее меню, как в больших спортивных магазинах:
 * слева список категорий, справа — товары категории, на которую наведён курсор.
 * На телефоне — по шагам: категории → товары → «Назад».
 * Категории и товары берутся из products.json, поэтому меню само обновится при новых товарах.
 */
export default function CatalogMenu() {
  const { products, categories } = useProducts()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('')
  // На телефоне: false — видна колонка категорий, true — товары выбранной категории
  const [showItems, setShowItems] = useState(false)
  const rootRef = useRef(null)
  const panelId = useId()
  const navigate = useNavigate()

  const current = active || categories[0] || ''
  const items = products.filter((p) => p.category === current)

  const close = () => {
    setOpen(false)
    setShowItems(false)
  }

  // Esc и клик мимо меню закрывают его
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && close()
    const onDown = (e) => rootRef.current && !rootRef.current.contains(e.target) && close()
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  const openCategory = (category) => {
    close()
    navigate(category ? `/?category=${encodeURIComponent(category)}` : '/', { state: { scrollToCatalog: true } })
  }

  const countOf = (category) => products.filter((p) => p.category === category).length

  return (
    <div className="catalog-menu" ref={rootRef}>
      <button
        type="button"
        className={open ? 'catalog-btn open' : 'catalog-btn'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? <X size={18} /> : <Menu size={18} />}
        <span>Каталог</span>
      </button>

      {open && (
        // Клик по товару закрывает меню (переход делает Link)
        <div id={panelId} className="catalog-panel" data-step={showItems ? 'items' : 'cats'} onClick={(e) => e.target.closest('a') && close()}>
          <nav className="catalog-cats" aria-label="Категории">
            <button type="button" className="catalog-cat catalog-all" onClick={() => openCategory('')}>
              <LayoutGrid size={18} />
              <span>Все товары</span>
              <small>{products.length}</small>
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={c === current ? 'catalog-cat active' : 'catalog-cat'}
                onMouseEnter={() => setActive(c)}
                onFocus={() => setActive(c)}
                onClick={() => {
                  setActive(c)
                  setShowItems(true)
                }}
              >
                <span className="catalog-cat-icon" aria-hidden="true"><ProductThumb product={products.find((p) => p.category === c)} /></span>
                <span>{c}</span>
                <ChevronRight size={16} className="catalog-chevron" />
              </button>
            ))}
          </nav>

          <section className="catalog-items" aria-label={current}>
            <button type="button" className="catalog-back" onClick={() => setShowItems(false)}>
              <ChevronLeft size={18} /> Все категории
            </button>
            <div className="catalog-items-head">
              <h3>{current}</h3>
              <button type="button" className="catalog-see-all" onClick={() => openCategory(current)}>
                Смотреть все {countOf(current)} {pluralize(countOf(current), ['товар', 'товара', 'товаров'])}
                <ChevronRight size={16} />
              </button>
            </div>
            <ul className="catalog-grid">
              {items.map((p) => (
                <li key={p.id}>
                  <Link to={`/product/${p.id}`} className="catalog-item">
                    <span className="catalog-item-icon" aria-hidden="true"><ProductThumb product={p} /></span>
                    <span className="catalog-item-text">
                      <span className="catalog-item-title">{p.title}</span>
                      <span className="catalog-item-price">
                        {formatPrice(p.price)}
                        {p.stock === 0 && <em> · нет в наличии</em>}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
