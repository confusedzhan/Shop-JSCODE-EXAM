import { z } from 'zod'

// Серверная валидация. Повторяет проверки фронтенда (src/lib/validation.js) — им доверять нельзя,
// запрос можно отправить в обход формы (curl, Postman, DevTools).

const NAME_RE = /^[\p{L}][\p{L}\s'-]*$/u
export const SORTS = ['popular', 'cheap', 'expensive', 'name', 'new']
export const ORDER_STATUSES = ['paid', 'shipped', 'done', 'cancelled']
export const TEST_CARDS = ['4242424242424242', '4000056655665556', '5555555555554444', '2223003122003222']

const name = z
  .string({ error: 'Укажите имя' })
  .trim()
  .min(2, 'Слишком короткое имя')
  .max(80, 'Слишком длинное имя')
  .regex(NAME_RE, 'Имя может содержать только буквы, пробел, дефис и апостроф')

const email = z
  .string({ error: 'Укажите электронную почту' })
  .trim()
  .toLowerCase()
  .max(120, 'Слишком длинный адрес')
  .pipe(z.email('Похоже, в адресе ошибка: нужен вид name@mail.kz'))

const password = z.string({ error: 'Введите пароль' }).min(8, 'Пароль — минимум 8 символов').max(72, 'Пароль — не длиннее 72 символов')

export const registerSchema = z.strictObject({ name, email, password })

export const loginSchema = z.strictObject({
  email,
  password: z.string({ error: 'Введите пароль' }).min(1, 'Введите пароль').max(72),
})

const page = z.coerce.number().int().min(1).max(10_000).default(1)
const limit = (max = 50, def = 12) => z.coerce.number().int().min(1).max(max).default(def)

export const productListSchema = z.object({
  q: z.string().trim().max(60, 'Запрос — не длиннее 60 символов').optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  sort: z.enum(SORTS).optional().default('popular'),
  inStock: z.enum(['0', '1', 'true', 'false']).optional().transform((v) => v === '1' || v === 'true'),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page,
  limit: limit(100, 12),
})

export const productIdSchema = z.object({ id: z.string().regex(/^[a-z0-9-]{1,20}$/i, 'Неверный артикул') })
export const numericIdSchema = z.object({ id: z.coerce.number().int().positive() })

const url = z.string().trim().max(255).url('Нужна ссылка http(s)').refine((v) => /^https?:\/\//i.test(v), 'Только http или https')

export const productSchema = z.strictObject({
  id: z.string().trim().regex(/^[a-z0-9-]{1,20}$/i, 'Артикул: латиница, цифры и дефис, до 20 символов'),
  title: z.string().trim().min(2, 'Название — минимум 2 символа').max(120),
  category: z.string().trim().min(2, 'Укажите категорию').max(60),
  price: z.coerce.number().int('Цена — целое число').min(0, 'Цена не может быть отрицательной').max(100_000_000),
  stock: z.coerce.number().int().min(0, 'Остаток не может быть отрицательным').max(100_000),
  rating: z.coerce.number().min(0).max(5).default(0),
  icon: z.string().trim().max(16).default(''),
  image: z.string().trim().max(255).regex(/^[\w./-]*$/, 'Путь к картинке: латиница, цифры, / . -').nullable().optional(),
  color: z.string().trim().regex(/^#[0-9a-f]{3,8}$/i, 'Цвет в формате #RRGGBB').default('#334155'),
  description: z.string().trim().min(10, 'Описание — минимум 10 символов').max(2000),
  specs: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  link: url.nullable().optional(),
})

export const productUpdateSchema = productSchema.omit({ id: true }).partial()

export const reviewListSchema = z.object({ page, limit: limit(50, 10) })

export const reviewSchema = z.strictObject({
  rating: z.coerce.number().int().min(1, 'Оценка от 1 до 5').max(5, 'Оценка от 1 до 5'),
  html: z.string().trim().min(10, 'Отзыв — не короче 10 символов').max(1000, 'Отзыв — не длиннее 1000 символов'),
})

function luhnValid(digits) {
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

export const orderSchema = z.strictObject({
  name,
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(z.string().regex(/^7[67]\d{9}$/, 'Номер в формате +7 7XX XXX-XX-XX')),
  city: z.string().trim().min(2, 'Выберите город').max(40),
  card: z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .pipe(
      z
        .string()
        .length(16, 'Номер карты — 16 цифр')
        .refine(luhnValid, 'Номер не прошёл проверку (алгоритм Луна)')
        .refine((v) => TEST_CARDS.includes(v), 'Только тестовые карты, например 4242 4242 4242 4242'),
    ),
  items: z
    .array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]{1,20}$/i), qty: z.coerce.number().int().min(1).max(99) }))
    .min(1, 'Корзина пуста')
    .max(50),
})

export const adminListSchema = z.object({
  q: z.string().trim().max(60).optional().default(''),
  status: z.enum(ORDER_STATUSES).optional(),
  page,
  limit: limit(100, 20),
})

export const orderStatusSchema = z.strictObject({ status: z.enum(ORDER_STATUSES, 'Неизвестный статус') })
export const userRoleSchema = z.strictObject({ role: z.enum(['user', 'admin'], 'Роль: user или admin') })
