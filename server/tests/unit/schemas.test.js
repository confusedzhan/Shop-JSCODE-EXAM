import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { loginSchema, orderSchema, productListSchema, productSchema, registerSchema, reviewSchema } from '../../src/lib/schemas.js'

describe('registerSchema', () => {
  it('принимает корректные данные и нормализует почту', () => {
    const r = registerSchema.parse({ name: ' Айгерим ', email: ' Test@Mail.KZ ', password: 'secret-123' })
    assert.equal(r.name, 'Айгерим')
    assert.equal(r.email, 'test@mail.kz')
  })

  it('отклоняет короткий пароль, плохую почту и имя с HTML', () => {
    const r = registerSchema.safeParse({ name: '<script>', email: 'nope', password: '123' })
    assert.equal(r.success, false)
    const paths = r.error.issues.map((i) => i.path[0])
    assert.deepEqual(new Set(paths), new Set(['name', 'email', 'password']))
  })

  it('не принимает лишние поля (например, role)', () => {
    const r = registerSchema.safeParse({ name: 'Ержан', email: 'e@mail.kz', password: 'secret-123', role: 'admin' })
    assert.equal(r.success, false)
  })
})

describe('loginSchema', () => {
  it('требует пароль', () => {
    assert.equal(loginSchema.safeParse({ email: 'a@b.kz', password: '' }).success, false)
  })
})

describe('productListSchema', () => {
  it('подставляет значения по умолчанию', () => {
    const r = productListSchema.parse({})
    assert.deepEqual({ page: r.page, limit: r.limit, sort: r.sort, inStock: r.inStock }, { page: 1, limit: 12, sort: 'popular', inStock: false })
  })

  it('отклоняет неизвестную сортировку и слишком большой limit', () => {
    assert.equal(productListSchema.safeParse({ sort: 'price; DROP TABLE users' }).success, false)
    assert.equal(productListSchema.safeParse({ limit: '1000' }).success, false)
  })

  it('превращает строки из адреса в числа', () => {
    const r = productListSchema.parse({ page: '3', limit: '5', inStock: '1' })
    assert.equal(r.page, 3)
    assert.equal(r.limit, 5)
    assert.equal(r.inStock, true)
  })
})

describe('productSchema', () => {
  const base = { id: 'p-999', title: 'Тестовый товар', category: 'Тест', price: 1000, stock: 1, description: 'Описание товара для теста' }

  it('принимает минимальный товар', () => {
    assert.equal(productSchema.safeParse(base).success, true)
  })

  it('отклоняет javascript:-ссылку и отрицательную цену', () => {
    assert.equal(productSchema.safeParse({ ...base, link: 'javascript:alert(1)' }).success, false)
    assert.equal(productSchema.safeParse({ ...base, price: -5 }).success, false)
  })
})

describe('reviewSchema', () => {
  it('оценка только от 1 до 5', () => {
    assert.equal(reviewSchema.safeParse({ rating: 6, html: 'Очень хороший товар' }).success, false)
    assert.equal(reviewSchema.safeParse({ rating: 5, html: 'Очень хороший товар' }).success, true)
  })
})

describe('orderSchema', () => {
  const order = { name: 'Данияр Ахметов', phone: '+7 701 123-45-67', city: 'Алматы', card: '4242 4242 4242 4242', items: [{ id: 'p-101', qty: 1 }] }

  it('принимает тестовую карту и очищает телефон до цифр', () => {
    const r = orderSchema.parse(order)
    assert.equal(r.phone, '77011234567')
    assert.equal(r.card, '4242424242424242')
  })

  it('не принимает настоящую (не тестовую) карту и карту с ошибкой Луна', () => {
    assert.equal(orderSchema.safeParse({ ...order, card: '4111 1111 1111 1111' }).success, false)
    assert.equal(orderSchema.safeParse({ ...order, card: '4242 4242 4242 4241' }).success, false)
  })

  it('не принимает цену от клиента', () => {
    assert.equal(orderSchema.safeParse({ ...order, items: [{ id: 'p-101', qty: 1, price: 1 }] }).success, false)
  })

  it('не принимает пустую корзину', () => {
    assert.equal(orderSchema.safeParse({ ...order, items: [] }).success, false)
  })
})
