// Все настройки берутся из переменных окружения (файл .env, docker-compose или панель хостинга).
const env = process.env

const isProd = env.NODE_ENV === 'production'
const isTest = env.NODE_ENV === 'test'

function required(name, fallbackForDev) {
  const value = env[name]
  if (value) return value
  if (!isProd) return fallbackForDev
  throw new Error(`Переменная окружения ${name} обязательна в production`)
}

/** Настройки TLS для mysql2: проверяем сертификат сервера всегда */
export function sslOptions(db) {
  if (!db.ssl) return undefined
  return db.sslCa ? { ca: db.sslCa, rejectUnauthorized: true } : { rejectUnauthorized: true }
}

export const config = {
  isProd,
  isTest,
  port: Number(env.PORT ?? 3000),
  db: {
    // DATABASE_URL (mysql://user:pass@host:3306/db) удобен на хостингах, отдельные поля — для XAMPP/Docker
    url: env.DATABASE_URL || null,
    host: env.DB_HOST ?? '127.0.0.1',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'root',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'shyn',
    ssl: env.DB_SSL === 'true',
    // Сертификат CA облачной базы (Aiven и др.) — содержимое PEM одной переменной
    sslCa: env.DB_SSL_CA ? env.DB_SSL_CA.replace(/\\n/g, '\n') : undefined,
  },
  jwtSecret: required('JWT_SECRET', 'dev-only-secret-change-me'),
  jwtTtl: env.JWT_TTL ?? '2h',
  bcryptRounds: Number(env.BCRYPT_ROUNDS ?? (isTest ? 4 : 12)),
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd,
  // Ограничение попыток входа/регистрации с одного IP
  authRateLimit: Number(env.AUTH_RATE_LIMIT ?? (isTest ? 1000 : 10)),
  logLevel: env.LOG_LEVEL ?? (isTest ? 'silent' : 'info'),
  // Папка со сборкой фронтенда (в Docker-образе — ./public). Если её нет, сервер отдаёт только API
  staticDir: env.STATIC_DIR ?? null,
  trustProxy: env.TRUST_PROXY ?? (isProd ? '1' : 'loopback'),
}
