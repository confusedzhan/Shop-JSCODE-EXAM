// Временный MySQL без установки (для быстрой проверки, когда нет ни XAMPP, ни Docker).
// Данные живут, пока запущен процесс. Порт — TEMP_DB_PORT (по умолчанию 3307).
//   npm run db:temp      → в другом терминале: npm run db:init && npm run dev  (с DB_PORT=3307)
import { createDB } from 'mysql-memory-server'

const port = Number(process.env.TEMP_DB_PORT ?? 3307)
const db = await createDB({ version: '8.4.x', port, logLevel: 'ERROR' })
console.log(`Временный MySQL запущен: 127.0.0.1:${db.port}, пользователь ${db.username}, без пароля. Ctrl+C — остановить.`)
const stop = async () => {
  await db.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
setInterval(() => {}, 1 << 30)
