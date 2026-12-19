import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import request from 'supertest'
import { csrfFrom, startTestDb } from '../helpers.js'

let ctx

before(async () => {
  ctx = await startTestDb()
}, { timeout: 600_000 })

after(async () => {
  await ctx?.stop()
})

/** Клиент, который как браузер хранит cookie и отправляет CSRF-заголовок */
async function client() {
  const agent = request.agent(ctx.app)
  const res = await agent.get('/api/auth/me').expect(200)
  const csrf = csrfFrom(res)
  assert.ok(csrf, 'сервер должен выдать CSRF-cookie')
  const send = (method) => (url, body) => agent[method](url).set('X-CSRF-Token', csrf).send(body)
  return { agent, csrf, get: (url) => agent.get(url), post: send('post'), put: send('put'), patch: send('patch'), delete: send('delete') }
}

const newUser = (suffix) => ({ name: 'Тестовый Пользователь', email: `user${suffix}@test.kz`, password: 'Strong-pass-1' })

describe('служебные маршруты', () => {
  it('GET /api/health — база доступна', async () => {
    const res = await request(ctx.app).get('/api/health').expect(200)
    assert.equal(res.body.db, 'up')
  })

  it('GET /metrics — метрики Prometheus', async () => {
    const res = await request(ctx.app).get('/metrics').expect(200)
    assert.match(res.text, /shyn_http_request_duration_seconds/)
  })

  it('неизвестный маршрут — 404 в формате JSON', async () => {
    const res = await request(ctx.app).get('/api/nope').expect(404)
    assert.equal(res.body.error.code, 'not_found')
  })

  it('заголовки безопасности (CSP, nosniff)', async () => {
    const res = await request(ctx.app).get('/api/health')
    assert.match(res.headers['content-security-policy'], /default-src 'self'/)
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(res.headers['x-powered-by'], undefined)
  })
})

describe('аутентификация', () => {
  it('регистрация → me → выход → вход', async () => {
    const c = await client()
    const user = newUser(1)
    const reg = await c.post('/api/auth/register', user).expect(201)
    assert.equal(reg.body.user.email, user.email)
    assert.equal(reg.body.user.role, 'user')
    assert.equal(reg.body.user.password_hash, undefined)
    const cookie = reg.headers['set-cookie'].find((s) => s.startsWith('shyn_token='))
    assert.match(cookie, /HttpOnly/)
    assert.match(cookie, /SameSite=Strict/)

    assert.equal((await c.get('/api/auth/me')).body.user.email, user.email)
    await c.post('/api/auth/logout').expect(204)
    assert.equal((await c.get('/api/auth/me')).body.user, null)

    const login = await c.post('/api/auth/login', { email: user.email, password: user.password }).expect(200)
    assert.equal(login.body.user.name, user.name)
  })

  it('повторная регистрация той же почты — 409', async () => {
    const c = await client()
    await c.post('/api/auth/register', newUser(2)).expect(201)
    const res = await c.post('/api/auth/register', { ...newUser(2), email: 'USER2@test.kz' }).expect(409)
    assert.ok(res.body.error.fields.email)
  })

  it('неверный пароль и несуществующая почта дают одинаковый ответ', async () => {
    const c = await client()
    await c.post('/api/auth/register', newUser(3)).expect(201)
    const wrong = await c.post('/api/auth/login', { email: 'user3@test.kz', password: 'wrong-password' }).expect(401)
    const missing = await c.post('/api/auth/login', { email: 'nobody@test.kz', password: 'wrong-password' }).expect(401)
    assert.equal(wrong.body.error.message, missing.body.error.message)
  })

  it('ошибки валидации возвращаются по полям', async () => {
    const c = await client()
    const res = await c.post('/api/auth/register', { name: '', email: 'bad', password: '1' }).expect(422)
    assert.deepEqual(Object.keys(res.body.error.fields).sort(), ['email', 'name', 'password'])
  })

  it('нельзя зарегистрироваться сразу администратором', async () => {
    const c = await client()
    await c.post('/api/auth/register', { ...newUser(4), role: 'admin' }).expect(422)
  })

  it('пароль хранится в базе только как bcrypt-хеш', async () => {
    const { query } = await import('../../src/db.js')
    const [row] = await query('SELECT password_hash FROM users WHERE email = ?', ['user1@test.kz'])
    assert.match(row.password_hash, /^\$2[aby]\$/)
    assert.ok(!row.password_hash.includes('Strong-pass-1'))
  })

  it('поддельный JWT не принимается', async () => {
    const res = await request(ctx.app).get('/api/auth/me').set('Cookie', 'shyn_token=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwicm9sZSI6ImFkbWluIn0.').expect(200)
    assert.equal(res.body.user, null)
  })
})

describe('CSRF', () => {
  it('POST без CSRF-заголовка отклоняется', async () => {
    const agent = request.agent(ctx.app)
    await agent.get('/api/auth/me')
    const res = await agent.post('/api/auth/login').send({ email: 'user1@test.kz', password: 'Strong-pass-1' }).expect(403)
    assert.equal(res.body.error.code, 'csrf')
  })

  it('POST с чужим токеном отклоняется', async () => {
    const agent = request.agent(ctx.app)
    await agent.get('/api/auth/me')
    await agent.post('/api/auth/login').set('X-CSRF-Token', 'forged').send({ email: 'a@b.kz', password: 'x' }).expect(403)
  })
})

describe('товары: поиск, фильтры, сортировка, пагинация', () => {
  it('список с пагинацией', async () => {
    const res = await request(ctx.app).get('/api/products?limit=5&page=2').expect(200)
    assert.equal(res.body.items.length, 5)
    assert.equal(res.body.page, 2)
    assert.ok(res.body.total >= 20)
    assert.equal(res.body.pages, Math.ceil(res.body.total / 5))
  })

  it('сортировка по цене', async () => {
    const res = await request(ctx.app).get('/api/products?sort=cheap&limit=100').expect(200)
    const prices = res.body.items.map((p) => p.price)
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b))
  })

  it('фильтр по категории и поиск', async () => {
    const cats = (await request(ctx.app).get('/api/categories').expect(200)).body
    assert.ok(cats.length > 0)
    const res = await request(ctx.app).get(`/api/products?category=${encodeURIComponent(cats[0].name)}&limit=100`).expect(200)
    assert.equal(res.body.total, cats[0].count)
    assert.ok(res.body.items.every((p) => p.category === cats[0].name))

    const found = await request(ctx.app).get(`/api/products?q=${encodeURIComponent('верёвка')}`).expect(200)
    assert.ok(found.body.total > 0)
  })

  it('SQL-инъекция в поиске — просто строка без результатов', async () => {
    const res = await request(ctx.app).get(`/api/products?q=${encodeURIComponent("' OR '1'='1")}`).expect(200)
    assert.equal(res.body.total, 0)
  })

  it('неверная сортировка — 422', async () => {
    await request(ctx.app).get('/api/products?sort=id;DROP TABLE users').expect(422)
  })

  it('карточка товара и 404', async () => {
    const res = await request(ctx.app).get('/api/products/p-101').expect(200)
    assert.ok(Array.isArray(res.body.specs))
    await request(ctx.app).get('/api/products/p-000').expect(404)
  })
})

describe('отзывы', () => {
  it('гость не может оставить отзыв', async () => {
    const c = await client()
    await c.post('/api/products/p-101/reviews', { rating: 5, html: 'Отличная верёвка, рекомендую' }).expect(401)
  })

  it('XSS вырезается при сохранении', async () => {
    const c = await client()
    await c.post('/api/auth/login', { email: 'user1@test.kz', password: 'Strong-pass-1' }).expect(200)
    const res = await c.post('/api/products/p-101/reviews', { rating: 4, html: '<b>Хорошая</b> верёвка <img src=x onerror=alert(1)><script>alert(2)</script>' }).expect(201)
    assert.equal(res.body.html, '<b>Хорошая</b> верёвка')
    assert.equal(res.body.author, 'Тестовый Пользователь')
    const list = await c.get('/api/products/p-101/reviews?limit=1').expect(200)
    assert.equal(list.body.items[0].id, res.body.id)
  })
})

describe('заказы', () => {
  const order = { name: 'Тестовый Покупатель', phone: '+7 701 123-45-67', city: 'Алматы', card: '4242 4242 4242 4242' }

  it('гость не может оформить заказ', async () => {
    const c = await client()
    await c.post('/api/orders', { ...order, items: [{ id: 'p-101', qty: 1 }] }).expect(401)
  })

  it('цена считается на сервере, остаток списывается', async () => {
    const c = await client()
    await c.post('/api/auth/register', newUser(10)).expect(201)
    const before = (await c.get('/api/products/p-101')).body
    const res = await c.post('/api/orders', { ...order, items: [{ id: 'p-101', qty: 2 }] }).expect(201)
    assert.match(res.body.id, /^SH-[0-9A-F]{6}$/)
    assert.equal(res.body.total, before.price * 2)
    assert.equal(res.body.cardLast4, '4242')
    const afterProduct = (await c.get('/api/products/p-101')).body
    assert.equal(afterProduct.stock, before.stock - 2)

    const my = await c.get('/api/orders/my').expect(200)
    assert.equal(my.body.total, 1)
    assert.equal(my.body.items[0].items[0].qty, 2)
  })

  it('нельзя купить больше, чем есть на складе', async () => {
    const c = await client()
    await c.post('/api/auth/register', newUser(11)).expect(201)
    const res = await c.post('/api/orders', { ...order, items: [{ id: 'p-101', qty: 99 }] }).expect(409)
    assert.equal(res.body.error.code, 'out_of_stock')
  })

  it('не тестовая карта отклоняется', async () => {
    const c = await client()
    await c.post('/api/auth/login', { email: 'user10@test.kz', password: 'Strong-pass-1' }).expect(200)
    const res = await c.post('/api/orders', { ...order, card: '4111 1111 1111 1111', items: [{ id: 'p-101', qty: 1 }] }).expect(422)
    assert.ok(res.body.error.fields.card)
  })
})

describe('роли и админ-панель', () => {
  it('обычный пользователь не попадает в админку', async () => {
    const c = await client()
    await c.post('/api/auth/login', { email: 'user1@test.kz', password: 'Strong-pass-1' }).expect(200)
    await c.get('/api/admin/stats').expect(403)
    await c.post('/api/products', {}).expect(403)
  })

  it('гость получает 401', async () => {
    await request(ctx.app).get('/api/admin/users').expect(401)
  })

  it('администратор: CRUD товара, заказы, пользователи, журнал', async () => {
    const c = await client()
    await c.post('/api/auth/login', { email: 'admin@test.kz', password: 'Admin-pass-123' }).expect(200)

    const created = await c
      .post('/api/products', { id: 'p-900', title: 'Тестовая каска', category: 'Каски', price: 15000, stock: 3, description: 'Каска для интеграционного теста', specs: ['Вес: 300 г'] })
      .expect(201)
    assert.equal(created.body.category, 'Каски')

    const updated = await c.put('/api/products/p-900', { price: 17000, title: '<b>Каска</b> Pro' }).expect(200)
    assert.equal(updated.body.price, 17000)
    assert.equal(updated.body.title, 'Каска Pro')

    await c.post('/api/products', { id: 'p-900', title: 'Дубль', category: 'Каски', price: 1, stock: 1, description: 'Повтор артикула' }).expect(409)
    await c.delete('/api/products/p-900').expect(204)
    await c.get('/api/products/p-900').expect(404)

    const stats = await c.get('/api/admin/stats').expect(200)
    assert.ok(stats.body.orders >= 1)

    const orders = await c.get('/api/admin/orders?status=paid').expect(200)
    const target = orders.body.items[0]
    const stockBefore = (await c.get(`/api/products/${target.items[0].id}`)).body.stock
    const cancelled = await c.patch(`/api/admin/orders/${target.id}`, { status: 'cancelled' }).expect(200)
    assert.equal(cancelled.body.status, 'cancelled')
    const stockAfter = (await c.get(`/api/products/${target.items[0].id}`)).body.stock
    assert.equal(stockAfter, stockBefore + target.items[0].qty)

    const users = await c.get('/api/admin/users?q=user1@').expect(200)
    const u = users.body.items.find((x) => x.email === 'user1@test.kz')
    await c.patch(`/api/admin/users/${u.id}`, { role: 'admin' }).expect(200)

    const audit = await c.get('/api/admin/audit?q=login_failed').expect(200)
    assert.ok(audit.body.total >= 1)
  })
})
