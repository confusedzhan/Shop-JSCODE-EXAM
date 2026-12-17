import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CART_STORAGE_KEY, MAX_QTY } from '../lib/config.js'
import { readJson, validateCart, writeJson } from '../lib/storage.js'
import { useProducts } from './ProductsContext.jsx'

const CartContext = createContext(null)

const loadCart = () => readJson(CART_STORAGE_KEY, validateCart, [])

/**
 * Корзина — общее состояние через контекст, переживает перезагрузку (localStorage).
 * В хранилище лежит только [{ id, qty }]. Цена, название и сумма каждый раз
 * берутся из каталога, поэтому подмена цены в DevTools ни на что не влияет.
 */
export function CartProvider({ children }) {
  const { byId, status } = useProducts()
  const [items, setItems] = useState(loadCart)

  // Сохраняем при каждом изменении
  useEffect(() => {
    writeJson(CART_STORAGE_KEY, items)
  }, [items])

  // Синхронизация между вкладками: читаем через ту же проверку структуры
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === CART_STORAGE_KEY) setItems(loadCart())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Когда каталог загружен — убираем из корзины товары, которых нет, и ограничиваем остатком
  useEffect(() => {
    if (status !== 'success') return
    setItems((prev) => {
      const next = prev
        .filter((i) => byId.has(i.id) && byId.get(i.id).stock > 0)
        .map((i) => ({ ...i, qty: Math.min(i.qty, byId.get(i.id).stock, MAX_QTY) }))
      const changed = next.length !== prev.length || next.some((i, idx) => i.qty !== prev[idx].qty)
      return changed ? next : prev
    })
  }, [status, byId])

  const limitFor = useCallback((id) => Math.min(byId.get(id)?.stock ?? MAX_QTY, MAX_QTY), [byId])

  const addItem = useCallback(
    (id, qty = 1) => {
      setItems((prev) => {
        const existing = prev.find((i) => i.id === id)
        const nextQty = Math.min((existing?.qty ?? 0) + qty, limitFor(id))
        if (nextQty < 1) return prev
        return existing ? prev.map((i) => (i.id === id ? { ...i, qty: nextQty } : i)) : [...prev, { id, qty: nextQty }]
      })
    },
    [limitFor],
  )

  const setQty = useCallback(
    (id, qty) => {
      const n = Math.floor(Number(qty))
      if (!Number.isFinite(n)) return
      setItems((prev) =>
        n < 1 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, qty: Math.min(n, limitFor(id)) } : i)),
      )
    },
    [limitFor],
  )

  const removeItem = useCallback((id) => setItems((prev) => prev.filter((i) => i.id !== id)), [])
  const clear = useCallback(() => setItems([]), [])

  // useMemo: без него объект value создавался бы заново на каждый рендер,
  // и все потребители контекста перерисовывались бы лишний раз
  const value = useMemo(() => {
    const lines = items.filter((i) => byId.has(i.id)).map((i) => ({ ...i, product: byId.get(i.id) }))
    const count = lines.reduce((sum, l) => sum + l.qty, 0)
    const total = lines.reduce((sum, l) => sum + l.qty * l.product.price, 0)
    return { items, lines, count, total, addItem, setQty, removeItem, clear, limitFor }
  }, [items, byId, addItem, setQty, removeItem, clear, limitFor])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart используется вне CartProvider')
  return ctx
}
