import { useCallback, useEffect, useState } from 'react'

/**
 * Загрузка JSON через fetch в useEffect с состояниями loading / error / success.
 * AbortController отменяет запрос при уходе с экрана или смене url:
 * нет setState в размонтированном компоненте и нет гонки ответов.
 *
 * Результат запоминается вместе с ключом запроса (url + номер попытки).
 * Если ключ сменился, а ответа ещё нет — значит, идёт загрузка (loading выводится, а не хранится).
 */
export function useFetchJson(url) {
  const [attempt, setAttempt] = useState(0)
  const key = `${url}#${attempt}`
  const [result, setResult] = useState({ key: null })

  useEffect(() => {
    const controller = new AbortController()

    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Сервер ответил ${response.status}`)
        return response.json()
      })
      .then((data) => setResult({ key, status: 'success', data, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return // запрос отменён нами — это не ошибка
        setResult({ key, status: 'error', data: null, error: error.message || 'Не удалось загрузить данные' })
      })

    return () => controller.abort()
  }, [url, key])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const current = result.key === key ? result : { status: 'loading', data: null, error: null }
  return { status: current.status, data: current.data, error: current.error, reload }
}
