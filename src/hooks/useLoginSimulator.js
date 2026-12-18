import { useCallback, useRef, useState } from 'react'
import { pbkdf2Hex, randomHex, safeEqual } from '../lib/crypto.js'

export const MAX_ATTEMPTS = 5 // модуль 9: попыток до блокировки
export const BASE_LOCK_SECONDS = 30 // каждая следующая блокировка вдвое длиннее
export const PBKDF2_ITERATIONS = 100_000
const DUMMY_SALT = '00'.repeat(16)

/** Учебный аккаунт: регистрации в магазине нет, базы данных тоже — он «зашит» в демо */
export const DEMO_EMAIL = 'demo@shyn.kz'
export const DEMO_PASSWORD = 'Shyn-2026!'

/**
 * Модуль 9: симулятор перебора. Ограничение попыток входа с журналом и растущей блокировкой.
 * Всё живёт в состоянии страницы: ничего не сохраняется и никуда не отправляется.
 * Пароль учебного аккаунта не хранится открыто — при первой попытке считается PBKDF2-хеш со случайной солью.
 */
export function useLoginSimulator() {
  const account = useRef(null)
  const [guard, setGuard] = useState({ failures: 0, lockouts: 0, lockedUntil: 0 })
  const [journal, setJournal] = useState([])

  const log = useCallback((entry) => {
    setJournal((prev) => [{ id: randomHex(6), time: new Date(), ...entry }, ...prev].slice(0, 50))
  }, [])

  const getAccount = useCallback(async () => {
    if (!account.current) {
      const salt = randomHex(16)
      account.current = { email: DEMO_EMAIL, salt, hash: await pbkdf2Hex(DEMO_PASSWORD, salt, PBKDF2_ITERATIONS) }
    }
    return account.current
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

      const demo = await getAccount()
      const found = key === demo.email ? demo : null
      // Хешируем даже для несуществующей почты: время ответа не выдаёт, есть ли аккаунт
      const hash = await pbkdf2Hex(password, found?.salt ?? DUMMY_SALT, PBKDF2_ITERATIONS)
      const ok = Boolean(found) && safeEqual(hash, found.hash)

      if (ok) {
        setGuard({ failures: 0, lockouts: 0, lockedUntil: 0 })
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
    [guard, log, getAccount],
  )

  const resetGuard = useCallback(() => {
    setGuard({ failures: 0, lockouts: 0, lockedUntil: 0 })
    log({ email: '—', result: 'reset', note: 'Блокировка сброшена кнопкой (так же легко её обойдёт атакующий)' })
  }, [log])

  return { guard, journal, login, resetGuard }
}
