import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import CatalogMenu from './CatalogMenu.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { SHOP_DOMAIN, SHOP_NAME } from '../lib/config.js'

function Header() {
  const { count } = useCart()
  const { user, isAdmin, status } = useAuth()
  const [open, setOpen] = useState(false)

  const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')

  return (
    <header className="header">
      <div className="container header-inner">
        <div className="header-left">
          <Link to="/" className="logo" aria-label={`${SHOP_NAME} — на главную`}>
            <img className="logo-mark" src={`${import.meta.env.BASE_URL}logo.png`} alt="" width="40" height="40" />
            <span>
              <strong>{SHOP_NAME}</strong>
              <small>горное снаряжение</small>
            </span>
          </Link>
          <CatalogMenu />
        </div>

        <button className="menu-toggle" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((o) => !o)}>
          {open ? '✕' : '☰'}
          <span className="sr-only">Меню</span>
        </button>

        {/* Клик по любой ссылке меню закрывает мобильное меню */}
        <nav id="main-nav" className={open ? 'nav open' : 'nav'} onClick={(e) => e.target.closest('a') && setOpen(false)}>
          {isAdmin && <NavLink to="/admin" className={navClass}>⚙️ Админка</NavLink>}
          {status !== 'offline' && (
            <NavLink to="/account" className={navClass}>
              {user ? `👤 ${user.name.split(' ')[0]}` : '👤 Войти'}
            </NavLink>
          )}
          <NavLink to="/cart" className={({ isActive }) => `${navClass({ isActive })} cart-link`}>
            🛒 Корзина
            {count > 0 && <span className="badge" aria-label={`товаров: ${count}`}>{count}</span>}
          </NavLink>
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <p>
          <strong>{SHOP_NAME}</strong> · {SHOP_DOMAIN} — учебный проект по курсу «Advanced Backend &amp; DevOps».
          Бренд и товары вымышлены, оплата — имитация (принимаются только тестовые карты).
        </p>
      </div>
    </footer>
  )
}

/**
 * Заставка на главной: пока страница не прокручена, виден только фон-фотография.
 * Стоит прокрутить на 12% высоты экрана — появляются шапка и каталог (см. liquid-theme.css).
 */
function useIntro(isHome) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > 0)
  useEffect(() => {
    if (!isHome) return
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.12)
    window.addEventListener('scroll', onScroll, { passive: true })
    // Проверяем позицию сразу после перехода на главную (scroll-события может не быть)
    const frame = requestAnimationFrame(onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [isHome])
  return isHome && !scrolled
}

export default function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  const intro = useIntro(isHome)
  // Фигурные скобки обязательны: в новых браузерах scrollTo возвращает Promise,
  // а эффект может вернуть только функцию очистки
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="app" data-home={isHome} data-intro={intro}>
      <a href="#main" className="skip-link">Перейти к содержимому</a>
      <Header />
      <main id="main" className="container main">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
