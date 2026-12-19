import fs from 'node:fs'
import path from 'node:path'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import crypto from 'node:crypto'
import { config } from './config.js'
import { query } from './db.js'
import { logger } from './logger.js'
import { metricsMiddleware, registry } from './metrics.js'
import { loadUser } from './middleware/auth.js'
import { csrfProtection } from './middleware/csrf.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import { adminRouter } from './routes/admin.js'
import { authRouter } from './routes/auth.js'
import { ordersRouter } from './routes/orders.js'
import { categoriesRouter, productsRouter } from './routes/products.js'
import { productReviewsRouter, reviewsRouter } from './routes/reviews.js'

// Та же политика, что в meta-теге index.html, но заголовком (его нельзя убрать изнутри страницы)
const CSP = {
  useDefaults: false,
  directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:'],
    fontSrc: ["'self'"],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameSrc: ["'none'"],
    frameAncestors: ["'none'"],
    workerSrc: ["'self'"],
    manifestSrc: ["'self'"],
  },
}

export function createApp() {
  const app = express()
  app.set('trust proxy', config.trustProxy)
  app.disable('x-powered-by')

  app.use(helmet({ contentSecurityPolicy: CSP }))
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = req.get('x-request-id') ?? crypto.randomUUID()
        res.setHeader('x-request-id', id)
        return id
      },
      autoLogging: { ignore: (req) => req.url === '/metrics' || req.url === '/api/health' },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    }),
  )
  app.use(metricsMiddleware)

  // Служебные маршруты: проверка живости (для Docker/хостинга) и метрики для Prometheus
  app.get('/api/health', async (_req, res) => {
    try {
      await query('SELECT 1')
      res.json({ status: 'ok', db: 'up', uptime: Math.round(process.uptime()) })
    } catch {
      res.status(503).json({ status: 'degraded', db: 'down' })
    }
  })
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', registry.contentType)
    res.end(await registry.metrics())
  })

  const api = express.Router()
  api.use(express.json({ limit: '50kb' }))
  api.use(cookieParser())
  api.use(csrfProtection)
  api.use(loadUser)
  api.use('/auth', authRouter)
  api.use('/products/:id/reviews', productReviewsRouter)
  api.use('/products', productsRouter)
  api.use('/categories', categoriesRouter)
  api.use('/reviews', reviewsRouter)
  api.use('/orders', ordersRouter)
  api.use('/admin', adminRouter)
  api.use(notFoundHandler)
  app.use('/api', api)

  // В Docker-образе тот же сервер раздаёт собранный фронтенд — один контейнер на хостинге
  if (config.staticDir && fs.existsSync(config.staticDir)) {
    app.use(express.static(config.staticDir, { index: 'index.html', maxAge: '1h' }))
    app.get('/{*splat}', (_req, res) => res.sendFile(path.resolve(config.staticDir, 'index.html')))
  }

  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
