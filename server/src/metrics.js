import client from 'prom-client'

// Метрики для Prometheus: /metrics. Стандартные метрики процесса Node.js + свои.
export const registry = new client.Registry()
client.collectDefaultMetrics({ register: registry, prefix: 'shyn_' })

export const httpDuration = new client.Histogram({
  name: 'shyn_http_request_duration_seconds',
  help: 'Длительность HTTP-запросов',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [registry],
})

export const authEvents = new client.Counter({
  name: 'shyn_auth_events_total',
  help: 'События аутентификации: register, login, login_failed, logout',
  labelNames: ['event'],
  registers: [registry],
})

export const ordersCreated = new client.Counter({
  name: 'shyn_orders_created_total',
  help: 'Оформленные заказы',
  registers: [registry],
})

export const ordersRevenue = new client.Counter({
  name: 'shyn_orders_revenue_tenge_total',
  help: 'Сумма оформленных заказов, тенге',
  registers: [registry],
})

/**
 * Шаблон маршрута для метки: /api/products/p-101/reviews → /api/products/:id/reviews.
 * Конкретные id в метках раздули бы число временных рядов в Prometheus.
 */
export function routeLabel(url, status) {
  const path = String(url).split('?')[0]
  if (!path.startsWith('/api/')) return path === '/metrics' ? '/metrics' : 'static'
  if (status === 404) return 'unmatched'
  return path.replace(/\/(?:[a-z]+-\d+|\d+|SH-[0-9A-F]{6})(?=\/|$)/gi, '/:id').replace(/\/$/, '')
}

/** Middleware: замеряет длительность каждого запроса */
export function metricsMiddleware(req, res, next) {
  const end = httpDuration.startTimer()
  res.on('finish', () => end({ method: req.method, route: routeLabel(req.originalUrl, res.statusCode), status: res.statusCode }))
  next()
}
