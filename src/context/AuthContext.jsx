import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'

const AuthContext = createContext(null)

/**
 * Кто вошёл — знает только сервер: JWT лежит в httpOnly-cookie, и JavaScript его не видит.
 * Фронтенд спрашивает GET /api/auth/me при загрузке и хранит в state только публичные поля
 * (имя, почта, роль). Пароль и токен в localStorage не попадают.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | offline

  const refresh = useCallback(
    () =>
      api('/auth/me').then(
        (data) => {
          setUser(data.user)
          setStatus('ready')
        },
        () => {
          setUser(null)
          setStatus('offline')
        },
      ),
    [],
  )

  useEffect(() => {
    let active = true
    api('/auth/me').then(
      (data) => active && (setUser(data.user), setStatus('ready')),
      () => active && (setUser(null), setStatus('offline')),
    )
    return () => {
      active = false
    }
  }, [])

  const register = useCallback(async (values) => {
    const data = await api('/auth/register', { method: 'POST', body: values })
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } })
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, status, isAdmin: user?.role === 'admin', register, login, logout, refresh }),
    [user, status, register, login, logout, refresh],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth используется вне AuthProvider')
  return ctx
}
