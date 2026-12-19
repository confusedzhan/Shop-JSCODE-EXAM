import { useEffect, useState } from 'react'

/** Значение, которое обновляется только после паузы в delay мс (поиск не шлёт запрос на каждую букву) */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}
