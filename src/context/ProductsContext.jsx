import { createContext, useContext, useMemo } from 'react'
import { useFetchJson } from '../hooks/useFetchJson.js'
import { dataUrl } from '../lib/config.js'

const ProductsContext = createContext(null)

/** Проверка структуры товара: битые записи из JSON отбрасываются, а не роняют страницу */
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
 * Каталог нужен на нескольких экранах (каталог, карточка, корзина, оформление),
 * поэтому он загружается один раз и раздаётся через контекст, без дублирования данных.
 */
export function ProductsProvider({ children }) {
  const { status, data, error, reload } = useFetchJson(dataUrl('products.json'))

  const value = useMemo(() => {
    const products = Array.isArray(data) ? data.filter(isValidProduct) : []
    const byId = new Map(products.map((p) => [p.id, p]))
    const categories = [...new Set(products.map((p) => p.category))]
    return { status, error, reload, products, byId, categories }
  }, [status, data, error, reload])

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useProducts() {
  const ctx = useContext(ProductsContext)
  if (!ctx) throw new Error('useProducts используется вне ProductsProvider')
  return ctx
}
