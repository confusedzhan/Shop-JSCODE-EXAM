import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'

const MODULES = [
  { n: 3, title: 'Витрина XSS', where: 'Отзывы о товаре с форматированием (DOMPurify)', to: '/security/xss' },
  { n: 4, title: 'Стойкость пароля', where: 'Проверка пароля по шаблонам, без регистрации', to: '/security/password' },
  { n: 6, title: 'Конструктор CSP', where: 'Служебная страница «Политика сайта», аудит', to: '/security/policy' },
  { n: 9, title: 'Симулятор перебора', where: 'Учебный вход: ограничение попыток с журналом', to: '/security/bruteforce' },
]

const HYGIENE = [
  ['Вывод данных', 'Только {текст}; HTML отзывов — через DOMPurify'],
  ['Ссылки', 'Белый список http/https, rel="noopener noreferrer"'],
  ['Что уходит наружу', 'Ничего: данные покупателя и пароли остаются в браузере'],
  ['Что хранится', 'В localStorage только id и количество товаров; аккаунтов и базы данных нет'],
  ['Чтение localStorage', 'JSON.parse в try/catch + проверка структуры'],
  ['Секреты', 'Их нет; .env в .gitignore'],
  ['Зависимости', 'package-lock.json, npm audit'],
  ['CSP', "meta-тег без 'unsafe-inline' в script-src"],
  ['Валидация', 'Форма проверяет ввод; сервер обязан проверить снова'],
]

export default function SecurityPage() {
  useDocumentTitle('Безопасность')
  return (
    <>
      <h1>Безопасность покупателя</h1>
      <p className="lead">
        В магазин встроены 4 учебных модуля защиты. Каждый честно показывает, что он умеет и чего не может сделать
        без настоящего сервера.
      </p>

      <div className="grid modules">
        {MODULES.map((m) => (
          <Link key={m.n} to={m.to} className="card module-card">
            <span className="module-n">{m.n}</span>
            <h3>{m.title}</h3>
            <p className="muted small">{m.where}</p>
          </Link>
        ))}
      </div>

      <section className="section">
        <h2>Базовая гигиена кода</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>№</th><th>Мера</th><th>Как сделано</th></tr></thead>
            <tbody>
              {HYGIENE.map(([what, how], i) => (
                <tr key={what}><td>{i + 1}</td><td>{what}</td><td>{how}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
