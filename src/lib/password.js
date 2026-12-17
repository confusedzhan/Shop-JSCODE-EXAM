/**
 * Модуль B2, тема 4: стойкость пароля по шаблонам, а не «полоска по длине».
 * Пароль анализируется только в памяти и нигде не сохраняется.
 *
 * Идея: формальная энтропия = длина × log2(размер алфавита) — так считают наивные проверки.
 * Но люди строят пароли по шаблонам (слово + год, qwerty, 123, leet-замены),
 * а атакующий перебирает именно шаблоны. Поэтому участки, попавшие в шаблон,
 * стоят всего несколько бит, а не log2(алфавит) за каждый символ.
 */

const KEYBOARD_ROWS = [
  'qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890',
  'йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю',
  '1qaz2wsx3edc', 'qazwsxedc',
]
const ALPHABETS = ['abcdefghijklmnopqrstuvwxyz', 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', '0123456789']
const LEET = { '@': 'a', 4: 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', $: 's', 5: 's', 7: 't', '+': 't' }

function poolSize(pw) {
  let pool = 0
  if (/[a-z]/.test(pw)) pool += 26
  if (/[A-Z]/.test(pw)) pool += 26
  if (/[0-9]/.test(pw)) pool += 10
  if (/[а-яё]/.test(pw)) pool += 33
  if (/[А-ЯЁ]/.test(pw)) pool += 33
  if (/[^a-zA-Z0-9а-яёА-ЯЁ]/.test(pw)) pool += 33
  return Math.max(pool, 1)
}

function unleet(s) {
  return [...s].map((c) => LEET[c] ?? c).join('')
}

/** Находит последовательности длиной ≥ 3 в строках-образцах (вперёд и назад) */
function findSequences(lower, sources) {
  const found = []
  for (const src of sources) {
    for (const line of [src, [...src].reverse().join('')]) {
      for (let i = 0; i < lower.length; i++) {
        let len = 0
        let pos = line.indexOf(lower[i])
        if (pos === -1) continue
        while (i + len < lower.length && line[pos + len] === lower[i + len]) len++
        if (len >= 3) {
          found.push({ start: i, end: i + len, text: lower.slice(i, i + len) })
          i += len - 1
        }
      }
    }
  }
  return found
}

export function analyzePassword(password, { commonPasswords = [], userInputs = [] } = {}) {
  const pw = password
  const lower = pw.toLowerCase()
  const findings = []
  const covered = new Array(pw.length).fill(false)
  let patternBits = 0

  const cover = (start, end, bits, text, type) => {
    // Учитываем шаблон, только если он покрывает ещё не учтённые символы
    let fresh = 0
    for (let i = start; i < end; i++) if (!covered[i]) fresh++
    if (fresh === 0) return
    for (let i = start; i < end; i++) covered[i] = true
    patternBits += bits
    findings.push({ type, text })
  }

  if (pw.length === 0) {
    return { formalBits: 0, adjustedBits: 0, score: 0, label: 'Нет пароля', findings: [], length: 0 }
  }

  // 1. Пароль целиком из списка популярных (в том числе через leet: p@ssw0rd)
  const common = new Set(commonPasswords.map((p) => p.toLowerCase()))
  const deleeted = unleet(lower)
  if (common.has(lower) || common.has(deleeted)) {
    cover(0, pw.length, Math.log2(common.size || 100), `Пароль из списка самых популярных («${lower}») — его подберут первым`, 'common')
  } else {
    // 2. Популярное слово внутри пароля
    for (const word of common) {
      if (word.length < 4 || /^\d+$/.test(word)) continue
      const idx = deleeted.indexOf(word)
      if (idx !== -1) {
        const leetUsed = lower.slice(idx, idx + word.length) !== word
        cover(idx, idx + word.length, Math.log2(common.size) + (leetUsed ? 1 : 0),
          `Содержит популярное слово «${word}»${leetUsed ? ' с заменой букв на цифры/символы — атакующие перебирают такие замены автоматически' : ''}`, 'word')
      }
    }
  }

  // 3. Личные данные (имя, часть почты)
  for (const input of userInputs) {
    const value = String(input || '').toLowerCase().split('@')[0]
    if (value.length < 3) continue
    const idx = deleeted.indexOf(unleet(value))
    if (idx !== -1) cover(idx, idx + value.length, 3, `Содержит ваши данные («${value}») — их знает любой, кто вас знает`, 'personal')
  }

  // 4. Годы и даты
  for (const m of pw.matchAll(/(19[5-9]\d|20[0-3]\d)/g)) {
    cover(m.index, m.index + 4, Math.log2(90), `Похоже на год (${m[0]}) — годы рождения перебирают в первую очередь`, 'year')
  }
  for (const m of pw.matchAll(/(0[1-9]|[12]\d|3[01])[.\-/]?(0[1-9]|1[0-2])[.\-/]?(\d{2}|\d{4})/g)) {
    cover(m.index, m.index + m[0].length, Math.log2(365 * 90), `Похоже на дату (${m[0]})`, 'date')
  }

  // 5. Клавиатурные ряды и алфавитные последовательности
  for (const s of findSequences(lower, KEYBOARD_ROWS)) {
    cover(s.start, s.end, Math.log2(s.text.length) + 4, `Клавиатурная последовательность «${s.text}»`, 'keyboard')
  }
  for (const s of findSequences(lower, ALPHABETS)) {
    cover(s.start, s.end, Math.log2(s.text.length) + 3, `Последовательность по алфавиту или цифрам «${s.text}»`, 'sequence')
  }

  // 6. Повторы: ааа, 1111, abcabc
  for (const m of pw.matchAll(/(.+?)\1{2,}|(.{2,})\2+/g)) {
    const unit = m[1] ?? m[2]
    cover(m.index, m.index + m[0].length, Math.log2(poolSize(unit)) * unit.length + Math.log2(m[0].length / unit.length),
      `Повтор «${unit}» × ${Math.round(m[0].length / unit.length)}`, 'repeat')
  }

  // 7. Типичный шаблон «Слово + цифры + знак» (Qwerty123!)
  if (/^[A-ZА-ЯЁ][a-zа-яё]+\d{1,4}[!@#$%.?]?$/.test(pw)) {
    findings.push({ type: 'template', text: 'Шаблон «Заглавная + слово + цифры + знак» — самый частый способ «усилить» пароль, его учитывают при переборе' })
    patternBits -= 2
  }

  if (pw.length < 8) findings.push({ type: 'length', text: `Всего ${pw.length} символов — меньше минимума 8` })
  if (/^\d+$/.test(pw)) findings.push({ type: 'digits', text: 'Только цифры — алфавит всего из 10 символов' })

  // Формальная энтропия (наивная)
  const pool = poolSize(pw)
  const formalBits = pw.length * Math.log2(pool)

  // Оценка с учётом шаблонов: не покрытые шаблонами символы + стоимость шаблонов
  const freeChars = covered.filter((c) => !c).length
  let adjustedBits = freeChars * Math.log2(pool) + Math.max(patternBits, 0)
  adjustedBits = Math.max(0, Math.min(adjustedBits, formalBits))

  const score = adjustedBits < 28 ? 0 : adjustedBits < 36 ? 1 : adjustedBits < 60 ? 2 : adjustedBits < 80 ? 3 : 4
  const label = ['Очень слабый', 'Слабый', 'Средний', 'Надёжный', 'Очень надёжный'][score]

  if (findings.length === 0) findings.push({ type: 'ok', text: 'Известных шаблонов не найдено' })

  return { formalBits, adjustedBits, score, label, findings, length: pw.length, pool }
}

/** Время полного перебора 2^bits вариантов при заданной скорости (в среднем — половина) */
export function crackTime(bits, guessesPerSecond) {
  const seconds = 2 ** bits / 2 / guessesPerSecond
  if (seconds < 1) return 'мгновенно'
  const units = [
    [60, 'сек'], [60, 'мин'], [24, 'ч'], [365, 'дн'], [100, 'лет'], [Infinity, 'веков'],
  ]
  let value = seconds
  for (const [size, name] of units) {
    if (value < size) {
      if (value > 1e6) return 'больше миллиона веков'
      return `≈ ${Math.round(value).toLocaleString('ru-RU')} ${name}`
    }
    value /= size
  }
  return 'больше миллиона веков'
}
