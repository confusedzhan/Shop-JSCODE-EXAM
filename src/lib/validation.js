/**
 * Проверка формы оформления заказа (мера B1.9).
 * ВАЖНО: проверка в браузере — только удобство для покупателя. Её обходят запросом
 * напрямую, поэтому настоящий сервер обязан проверить все эти данные заново.
 */

// Публичные тестовые номера карт платёжных систем. Настоящие карты не принимаются.
export const TEST_CARDS = ['4242424242424242', '4000056655665556', '5555555555554444', '2223003122003222']

export function luhnValid(digits) {
  let sum = 0
  let double = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i])
    if (double) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
    double = !double
  }
  return digits.length > 0 && sum % 10 === 0
}

export const onlyDigits = (s) => String(s).replace(/\D/g, '')

export function formatCardNumber(value) {
  return onlyDigits(value).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
}

export function formatPhone(value) {
  let d = onlyDigits(value)
  if (d.startsWith('8')) d = '7' + d.slice(1)
  if (!d.startsWith('7')) d = '7' + d
  d = d.slice(0, 11)
  const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)]
  let out = '+7'
  if (p[0]) out += ` ${p[0]}`
  if (p[1]) out += ` ${p[1]}`
  if (p[2]) out += `-${p[2]}`
  if (p[3]) out += `-${p[3]}`
  return out
}

export function validateEmail(email) {
  const v = email.trim()
  if (!v) return 'Укажите электронную почту'
  if (v.length > 120) return 'Слишком длинный адрес'
  if (!/^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/.test(v)) return 'Похоже, в адресе ошибка: нужен вид name@mail.kz'
  return ''
}

export function validateName(name) {
  const v = name.trim()
  if (!v) return 'Укажите имя и фамилию'
  if (v.length < 2) return 'Слишком короткое имя'
  if (v.length > 80) return 'Слишком длинное имя'
  if (!/^[\p{L}][\p{L}\s'-]*$/u.test(v)) return 'Имя может содержать только буквы, пробел, дефис и апостроф'
  return ''
}

export function validatePhone(value) {
  const phone = onlyDigits(value)
  if (!phone || phone === '7') return 'Укажите номер телефона'
  if (phone.length !== 11 || !/^7[0-9]{10}$/.test(phone)) return 'Номер в формате +7 7XX XXX-XX-XX'
  if (phone[1] !== '7' && phone[1] !== '6') return 'Мобильный номер начинается с +7 7…'
  return ''
}

/** Проверка тестовой карты: 16 цифр, алгоритм Луна, только номера из TEST_CARDS */
export function validateCard({ number, expiry, cvc }) {
  const errors = {}
  const card = onlyDigits(number)
  if (card.length !== 16) errors.number = 'Номер карты — 16 цифр'
  else if (!luhnValid(card)) errors.number = 'Номер не прошёл проверку (алгоритм Луна)'
  else if (!TEST_CARDS.includes(card)) errors.number = 'Только тестовые карты, например 4242 4242 4242 4242'

  const m = String(expiry).match(/^(\d{2})\/(\d{2})$/)
  if (!m) errors.exp = 'Срок в формате ММ/ГГ'
  else {
    const month = Number(m[1])
    const year = 2000 + Number(m[2])
    const now = new Date()
    if (month < 1 || month > 12) errors.exp = 'Месяц от 01 до 12'
    else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) errors.exp = 'Срок карты истёк'
  }
  if (!/^\d{3}$/.test(cvc)) errors.cvc = 'CVC — 3 цифры'
  return errors
}

/**
 * Проверка всей формы оформления: покупатель (имя, телефон, город) + тестовая карта.
 * Ключи ошибок совпадают с именами полей формы: name, phone, city, number, exp, cvc.
 */
export function validateCheckout(v) {
  const errors = {}
  const nameError = validateName(v.name)
  if (nameError) errors.name = nameError
  const phoneError = validatePhone(v.phone)
  if (phoneError) errors.phone = phoneError
  if (!v.city) errors.city = 'Выберите город'
  return { ...errors, ...validateCard(v) }
}
