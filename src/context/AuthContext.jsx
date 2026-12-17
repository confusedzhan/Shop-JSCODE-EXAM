import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { pbkdf2Hex, randomHex, safeEqual } from '../lib/crypto.js'

const AuthContext = createContext(null)

export const MAX_ATTEMPTS = 5 // модуль 9: попыток до блокировки
export const BASE_LOCK_SECONDS = 30 // каждая следующая блокировка вдвое длиннее
export const PBKDF2_ITERATIONS = 100_000
const DUMMY_SALT = '00'.repeat(16)

/**
 * Имитация входа в личный кабинет с модулем 9 (симулятор перебора):
 * ограничение попыток с журналом и растущей блокировкой.
 * Сессия (кто вошёл) хранится только в памяти (state), не в localStorage.
 * Учебные аккаунты живут только в памяти вкладки: после перезагрузки их нет.
 * Пароль не хранится — только PBKDF2-хеш с солью, тоже в памяти.
 */
export function AuthProvider({ children }) {
  const accounts = useRef(new Map())
  const [user, setUser] = useState(null)
  const [logoutReason, setLogoutReason] = useState('')
  const [guard, setGuard] = useState({ failures: 0, lockouts: 0, lockedUntil: 0 })
  const [journal, setJournal] = useState([])

  const log = useCallback((entry) => {
    setJournal((prev) => [{ id: randomHex(6), time: new Date(), ...entry }, ...prev].slice(0, 50))
  }, [])

  const register = useCallback(
    async ({ name, email, password }) => {
      const key = email.trim().toLowerCase()
      if (accounts.current.has(key)) throw new Error('Аккаунт с такой почтой уже создан в этой вкладке')
      const salt = randomHex(16)
      const hash = await pbkdf2Hex(password, salt, PBKDF2_ITERATIONS)
      accounts.current.set(key, { name: name.trim(), email: key, salt, hash })
      log({ email: key, result: 'register', note: 'Аккаунт создан (хеш PBKDF2 в памяти)' })
    },
    [log],
  )

  const logout = useCallback((reason = 'Вы вышли из аккаунта') => {
    setUser(null)
    setLogoutReason(reason)
  }, [])

  const login = useCallback(
    async (email, password) => {
      const key = email.trim().toLowerCase()
      const now = Date.now()
      if (guard.lockedUntil > now) {
        const wait = Math.ceil((guard.lockedUntil - now) / 1000)
        log({ email: key, result: 'blocked', note: `Попытка во время блокировки (ещё ${wait} с)` })
        throw new Error(`Слишком много попыток. Подождите ${wait} с`)
      }

      const account = accounts.current.get(key)
      // Хешируем даже для несуществующей почты: время ответа не выдаёт, есть ли аккаунт
      const hash = await pbkdf2Hex(password, account?.salt ?? DUMMY_SALT, PBKDF2_ITERATIONS)
      const ok = Boolean(account) && safeEqual(hash, account.hash)

      if (ok) {
        setGuard({ failures: 0, lockouts: 0, lockedUntil: 0 })
        setUser({ email: key, name: account.name })
        setLogoutReason('')
        log({ email: key, result: 'success', note: 'Вход выполнен' })
        return
      }

      const failures = guard.failures + 1
      if (failures >= MAX_ATTEMPTS) {
        const lockouts = guard.lockouts + 1
        const seconds = BASE_LOCK_SECONDS * 2 ** (lockouts - 1)
        setGuard({ failures: 0, lockouts, lockedUntil: now + seconds * 1000 })
        log({ email: key, result: 'locked', note: `${MAX_ATTEMPTS} неудачных попыток → блокировка на ${seconds} с` })
        throw new Error(`Неверная почта или пароль. Вход заблокирован на ${seconds} с`)
      }
      setGuard((g) => ({ ...g, failures }))
      log({ email: key, result: 'fail', note: `Неудачная попытка ${failures} из ${MAX_ATTEMPTS}` })
      // Одинаковое сообщение для «нет такой почты» и «неверный пароль»
      throw new Error(`Неверная почта или пароль. Осталось попыток: ${MAX_ATTEMPTS - failures}`)
    },
    [guard, log],
  )

  const resetGuard = useCallback(() => {
    setGuard({ failures: 0, lockouts: 0, lockedUntil: 0 })
    log({ email: '—', result: 'reset', note: 'Блокировка сброшена кнопкой (так же легко её обойдёт атакующий)' })
  }, [log])

  const value = useMemo(
    () => ({
      user,
      logoutReason,
      guard,
      journal,
      register,
      login,
      logout,
      resetGuard,
    }),
    [user, logoutReason, guard, journal, register, login, logout, resetGuard],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth используется вне AuthProvider')
  return ctx
}
