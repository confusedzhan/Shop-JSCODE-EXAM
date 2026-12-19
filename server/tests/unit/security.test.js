import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { tokensMatch } from '../../src/middleware/csrf.js'
import { pageResult, paginate } from '../../src/lib/pagination.js'
import { plainText, sanitizeReviewHtml } from '../../src/lib/sanitize.js'
import { buildProductFilter } from '../../src/routes/products.js'

describe('sanitizeReviewHtml', () => {
  it('оставляет разрешённое форматирование', () => {
    assert.equal(sanitizeReviewHtml('<p><b>Отлично</b></p>'), '<p><b>Отлично</b></p>')
  })

  it('удаляет script, обработчики событий и картинки', () => {
    const out = sanitizeReviewHtml('<p onclick="x()">Текст</p><script>alert(1)</script><img src=x onerror=alert(1)>')
    assert.equal(out, '<p>Текст</p>')
  })

  it('удаляет javascript:-ссылки вместе с тегом a', () => {
    assert.equal(sanitizeReviewHtml('<a href="javascript:alert(1)">клик</a>'), 'клик')
  })
})

describe('plainText', () => {
  it('убирает любые теги', () => {
    assert.equal(plainText('<b>Алматы</b><script>x</script>'), 'Алматы')
  })
})

describe('tokensMatch', () => {
  it('сравнивает токены', () => {
    assert.equal(tokensMatch('abc', 'abc'), true)
    assert.equal(tokensMatch('abc', 'abd'), false)
    assert.equal(tokensMatch('abc', 'abcd'), false)
    assert.equal(tokensMatch(undefined, 'abc'), false)
    assert.equal(tokensMatch('', ''), false)
  })
})

describe('paginate', () => {
  it('считает offset и ограничивает размер страницы', () => {
    assert.deepEqual(paginate(3, 10), { page: 3, limit: 10, offset: 20 })
    assert.deepEqual(paginate(-1, 500, 100), { page: 1, limit: 100, offset: 0 })
    assert.equal(pageResult([], 25, { page: 1, limit: 10 }).pages, 3)
    assert.equal(pageResult([], 0, { page: 1, limit: 10 }).pages, 1)
  })
})

describe('buildProductFilter', () => {
  it('передаёт поиск только через плейсхолдеры', () => {
    const { sql, params } = buildProductFilter({ q: "' OR 1=1 --", category: '', inStock: false })
    assert.ok(!sql.includes('OR 1=1'))
    assert.equal(params[0], "%' OR 1=1 --%")
  })

  it('экранирует % и _ в поиске', () => {
    const { params } = buildProductFilter({ q: '100%_', category: '', inStock: false })
    assert.equal(params[0], '%100\\%\\_%')
  })

  it('собирает несколько условий', () => {
    const { sql, params } = buildProductFilter({ q: '', category: 'Верёвки', inStock: true, minPrice: 100, maxPrice: 500 })
    assert.equal(sql, 'WHERE c.name = ? AND p.stock > 0 AND p.price >= ? AND p.price <= ?')
    assert.deepEqual(params, ['Верёвки', 100, 500])
  })
})

describe('routeLabel (метки Prometheus)', async () => {
  const { routeLabel } = await import('../../src/metrics.js')
  it('заменяет id на :id', () => {
    assert.equal(routeLabel('/api/products/p-101/reviews?page=2', 200), '/api/products/:id/reviews')
    assert.equal(routeLabel('/api/admin/users/15', 200), '/api/admin/users/:id')
    assert.equal(routeLabel('/api/admin/orders/SH-4F2A9C', 200), '/api/admin/orders/:id')
    assert.equal(routeLabel('/api/products?q=x', 200), '/api/products')
  })
  it('не плодит метки для 404 и статики', () => {
    assert.equal(routeLabel('/api/random-garbage-123', 404), 'unmatched')
    assert.equal(routeLabel('/assets/index.js', 200), 'static')
  })
})
