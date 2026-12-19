import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'
import { dataUrl } from '../lib/config.js'

const ProductsContext = createContext(null)

/** Проверка структуры товара: битые записи отбрасываются, а не роняют страницу */
function isValidProduct(p) {
  return (
    p && typeof p === 'object' &&
    typeof p.id === 'string' &&
    typeof p.title === 'string' &&
    typeof p.category === 'string' &&
    Number.isFinite(p.price) && p.price >= 0 &&
    Number.isInteger(p.stock) && p.stock >= 0
  )
}

/**
 * Полный каталог нужен корзине, меню «Каталог» и карточке товара, поэтому загружается один раз.
 * Источник — REST API (GET /api/products). Если сервера нет (статическая копия на GitHub Pages),
 * берём public/data/products.json и помечаем source = 'static': вход, заказы и отзывы тогда недоступны.
 */
export function ProductsProvider({ children }) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'loading', data: [], error: null, source: null })

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    api('/products', { query: { limit: 100, sort: 'popular' }, signal })
      .then((page) => setState({ status: 'success', data: page.items, error: null, source: 'api' }))
      .catch(async (err) => {
        if (err.name === 'AbortError') return
        // Сервер ответил ошибкой — показываем её. Сервера нет вообще (0/404 от статического хостинга) — запасной JSON
        if (err.status !== 0 && err.status !== 404) return setState({ status: 'error', data: [], error: err.message, source: 'api' })
        try {
          const res = await fetch(dataUrl('products.json'), { signal })
          if (!res.ok) throw new Error(`Сервер ответил ${res.status}`)
          setState({ status: 'success', data: await res.json(), error: null, source: 'static' })
        } catch (e) {
          if (e.name !== 'AbortError') setState({ status: 'error', data: [], error: e.message, source: null })
        }
      })
    return () => controller.abort()
  }, [attempt])

  const reload = useCallback(() => {
    setState((s) => (s.status === 'error' ? { ...s, status: 'loading', error: null } : s))
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo(() => {
    const products = Array.isArray(state.data) ? state.data.filter(isValidProduct) : []
    const byId = new Map(products.map((p) => [p.id, p]))
    const categories = [...new Set(products.map((p) => p.category))]
    return { status: state.status, error: state.error, source: state.source, reload, products, byId, categories }
  }, [state, reload])

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProducts() {
  const ctx = useContext(ProductsContext)
  if (!ctx) throw new Error('useProducts используется вне ProductsProvider')
  return ctx
}
