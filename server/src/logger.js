import pino from 'pino'
import { config } from './config.js'

// Структурированные JSON-логи: их удобно собирать в Loki/ELK и искать по полям
export const logger = pino({
  level: config.logLevel,
  base: { service: 'shyn-api' },
  redact: {
    // Пароли, токены и cookie никогда не попадают в логи
    paths: ['req.headers.cookie', 'req.headers.authorization', 'req.headers["x-csrf-token"]', 'res.headers["set-cookie"]', '*.password'],
    censor: '[скрыто]',
  },
})
