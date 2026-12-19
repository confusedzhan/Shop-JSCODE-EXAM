// Выдать роль администратора уже зарегистрированному пользователю:
//   npm run make-admin -- user@mail.kz
import { closePool, query } from '../src/db.js'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Укажите почту: npm run make-admin -- user@mail.kz')
  process.exit(1)
}
const result = await query("UPDATE users SET role = 'admin' WHERE email = ?", [email])
console.log(result.affectedRows ? `${email} теперь администратор` : `Пользователь ${email} не найден — сначала зарегистрируйтесь на сайте`)
await closePool()
