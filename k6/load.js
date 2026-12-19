// Нагрузочный тест k6.  Запуск:  k6 run k6/load.js   (адрес — переменная BASE_URL)
//   k6 run -e BASE_URL=http://localhost:8080 k6/load.js
//   k6 run -e PROFILE=stress k6/load.js     — стресс-тест: нагрузка растёт до 200 пользователей
import http from 'k6/http'
import { check, group, sleep } from 'k6'

const BASE = __ENV.BASE_URL || 'http://localhost:8080'

const PROFILES = {
  // Обычная нагрузка: 20 → 50 одновременных покупателей
  load: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  // Стресс: ищем точку, где растут ошибки и время ответа
  stress: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 100 },
    { duration: '1m', target: 200 },
    { duration: '30s', target: 0 },
  ],
}

export const options = {
  stages: PROFILES[__ENV.PROFILE || 'load'],
  thresholds: {
    http_req_failed: ['rate<0.01'], // меньше 1% ошибок
    http_req_duration: ['p(95)<500'], // 95% запросов быстрее 500 мс
    'http_req_duration{name:catalog}': ['p(95)<400'],
  },
}

const QUERIES = ['', 'верёвка', 'лыжи', 'сноуборд', 'куртка', 'каска']
const SORTS = ['popular', 'cheap', 'expensive', 'name']

export default function () {
  group('каталог', () => {
    const q = QUERIES[Math.floor(Math.random() * QUERIES.length)]
    const sort = SORTS[Math.floor(Math.random() * SORTS.length)]
    const res = http.get(`${BASE}/api/products?q=${encodeURIComponent(q)}&sort=${sort}&page=1&limit=12`, { tags: { name: 'catalog' } })
    check(res, { 'каталог 200': (r) => r.status === 200, 'есть items': (r) => Array.isArray(r.json('items')) })
    const items = res.json('items') || []
    if (items.length) {
      const id = items[Math.floor(Math.random() * items.length)].id
      check(http.get(`${BASE}/api/products/${id}`, { tags: { name: 'product' } }), { 'товар 200': (r) => r.status === 200 })
      check(http.get(`${BASE}/api/products/${id}/reviews?limit=5`, { tags: { name: 'reviews' } }), { 'отзывы 200': (r) => r.status === 200 })
    }
  })
  group('категории и сессия', () => {
    check(http.get(`${BASE}/api/categories`, { tags: { name: 'categories' } }), { 'категории 200': (r) => r.status === 200 })
    check(http.get(`${BASE}/api/auth/me`, { tags: { name: 'me' } }), { 'me 200': (r) => r.status === 200 })
  })
  sleep(1 + Math.random())
}
