import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api.js'

/**
 * GET-запрос к API с состояниями loading / error / success (как useFetchJson).
 * Повторный запрос при смене path/query, отмена через AbortController.
 */
export function useApi(path, query) {
  const [attempt, setAttempt] = useState(0)
  const queryKey = JSON.stringify(query ?? {})
  const key = path ? `${path}?${queryKey}#${attempt}` : null
  const [result, setResult] = useState({ key: null })

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    api(path, { query: JSON.parse(queryKey), signal: controller.signal })
      .then((data) => setResult({ key, status: 'success', data, error: null, errorStatus: 0 }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setResult({ key, status: 'error', data: null, error: err.message, errorStatus: err.status })
      })
    return () => controller.abort()
  }, [path, queryKey, key])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  // Пока идёт новый запрос, отдаём прошлые данные (stale): список не мигает при вводе в поиск
  const current = result.key === key ? result : { status: key ? 'loading' : 'idle', data: key ? (result.data ?? null) : null, error: null }
  return { status: current.status, data: current.data, error: current.error, errorStatus: current.errorStatus ?? 0, reload }
}
