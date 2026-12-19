import { createApp } from './app.js'
import { config } from './config.js'
import { closePool } from './db.js'
import { logger } from './logger.js'

const server = createApp().listen(config.port, () => {
  logger.info({ port: config.port }, `API запущен: http://localhost:${config.port}/api/health`)
})

// Корректное завершение: Docker посылает SIGTERM, дожидаемся текущих запросов и закрываем пул БД
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    logger.info({ signal }, 'shutting down')
    server.close(async () => {
      await closePool()
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 10_000).unref()
  })
}
