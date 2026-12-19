# Shyn — интернет-магазин горного снаряжения

Командный проект по курсу **Advanced Backend & DevOps**. Магазин снаряжения для скалолазания, лыж и сноуборда: React-фронтенд, REST API на Express, база MySQL, Docker, CI/CD, мониторинг Prometheus + Grafana и нагрузочные тесты k6.

> Бренд, домен (`shyn.shop.example`) и товары вымышлены. Оплата — **имитация**: принимаются только тестовые карты, из номера сохраняются 4 последние цифры.

## Что умеет

| Требование курса | Как сделано |
|---|---|
| Регистрация, вход, выход | `/#/account`; bcrypt, JWT в httpOnly-cookie |
| Роли | `user` и `admin`; роль проверяется на сервере при каждом запросе |
| Основной функционал | каталог 24 товаров, карточки, отзывы, корзина, оформление и история заказов |
| Админ-панель | `/#/admin`: сводка, CRUD товаров, заказы и их статусы, пользователи и роли, журнал действий |
| Адаптивный интерфейс | телефон и компьютер, `prefers-reduced-motion` |
| База данных | MySQL 8 / MariaDB, 7 таблиц с внешними ключами и индексами — [`server/db/schema.sql`](server/db/schema.sql) |
| RESTful API | [`docs/API.md`](docs/API.md) |
| Валидация и ошибки | в браузере — подсказки, на сервере — схемы zod; единый JSON-формат ошибок |
| Поиск, фильтры, сортировка, пагинация | на сервере: `GET /api/products?q=&category=&inStock=&sort=&page=` |
| Логирование | JSON-логи pino с request-id + таблица `audit_log` (видна в админке) |
| Тесты | 25 unit + 28 интеграционных (`node:test` + supertest на настоящем MySQL) |
| Безопасность | см. раздел «Безопасность» |
| Docker | `Dockerfile` (фронт + API в одном образе) и `docker-compose.yml` (MySQL, phpMyAdmin, app, Prometheus, Grafana) |
| CI/CD | `.github/workflows/ci.yml`: lint → сборка → тесты с MySQL → Docker-образ → деплой |
| Мониторинг | `/metrics` → Prometheus → готовый дашборд Grafana |
| Нагрузочное тестирование | `k6/load.js` (профили load и stress) |

## Технологии

**Фронтенд:** React 19 · React Router 7 · Vite 8 · DOMPurify · WebGL
**Бэкенд:** Node.js 22 · Express 5 · mysql2 · zod · bcryptjs · jsonwebtoken · helmet · express-rate-limit · pino · prom-client
**DevOps:** Docker · docker-compose · GitHub Actions · Prometheus · Grafana · k6

## Структура

```
├── src/                     фронтенд (React)
│   ├── context/             AuthContext (вход), ProductsContext (каталог), CartContext (корзина)
│   ├── lib/api.js           клиент REST API с CSRF-заголовком
│   ├── pages/               каталог, товар, корзина, оформление, AccountPage (вход/регистрация), admin/
│   └── components/          шапка, карточки, отзывы, пагинация, форма оплаты
├── public/data/             стартовые данные: товары и отзывы (ими заполняется база)
├── server/                  бэкенд (Express)
│   ├── src/app.js           сборка приложения: helmet, логи, метрики, CSRF, маршруты
│   ├── src/routes/          auth, products, reviews, orders, admin
│   ├── src/middleware/      auth (JWT, роли), csrf, validate (zod), error
│   ├── src/lib/             схемы валидации, санитизация, пагинация, журнал
│   ├── db/schema.sql        схема БД
│   ├── db/init.js           создание таблиц + стартовые данные + администратор
│   └── tests/               unit/ и integration/
├── monitoring/              Prometheus и Grafana (источник данных + дашборд)
├── k6/load.js               нагрузочный тест
├── Dockerfile, docker-compose.yml
└── docs/                    API.md, PLAN.md (план, роли, ветки, шаблон отчёта)
```

## Схема базы данных

```
users ──< orders ──< order_items >── products >── categories
  │                                      │
  └──────────< reviews >─────────────────┘
users ──< audit_log
```

- `users` — имя, почта (уникальная), bcrypt-хеш, роль.
- `products` → `categories` — цена, остаток, характеристики (JSON), индексы по цене, рейтингу и категории.
- `orders` + `order_items` — заказ и состав. Цена фиксируется на момент покупки.
- `reviews` — отзыв привязан к товару и автору.
- `audit_log` — кто, что и с какого IP сделал.

## Запуск

### Вариант 1. Docker (всё сразу)

```bash
cp .env.example .env          # задайте пароли и JWT_SECRET
docker compose up -d --build
```

| Сервис | Адрес |
|---|---|
| Магазин | http://localhost:8080 |
| phpMyAdmin | http://localhost:8081 (логин и пароль — `MYSQL_USER` / `MYSQL_PASSWORD` из `.env`) |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 (`admin` / `GRAFANA_ADMIN_PASSWORD`), дашборд «Shyn API» |

При первом запуске контейнер `app` сам создаёт таблицы, загружает товары и отзывы и создаёт администратора из `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

### Вариант 2. XAMPP / OpenServer (MySQL + phpMyAdmin) без Docker

Нужен Node.js 22+.

1. Запустите MySQL в XAMPP. phpMyAdmin — http://localhost/phpmyadmin.
2. Настройте и заполните базу:
   ```bash
   cd server
   npm install
   cp .env.example .env       # для XAMPP: DB_USER=root, DB_PASSWORD пустой; задайте JWT_SECRET и ADMIN_PASSWORD
   npm run db:init            # создаст базу shyn, таблицы, товары, отзывы и администратора
   npm run dev                # API: http://localhost:3000/api/health
   ```
   Можно и вручную: в phpMyAdmin создать базу `shyn` и выполнить `server/db/schema.sql` во вкладке «SQL».
3. В другом терминале, в корне проекта:
   ```bash
   npm install
   npm run dev                # сайт: http://localhost:5173 (запросы /api уходят на порт 3000)
   ```

Выдать роль администратора уже зарегистрированному пользователю: `npm run make-admin -- почта@mail.kz` (в папке `server`).

Если нет ни XAMPP, ни Docker: `npm run db:temp` в `server/` запускает временный MySQL на порту 3307 (данные пропадут после остановки). Тогда в `.env` укажите `DB_PORT=3307`.

### Тестовые данные

- Карта: `4242 4242 4242 4242`, любой будущий срок, любой CVC.
- Телефон: `+7 701 123-45-67`.

## Тесты

```bash
cd server
npm test                   # всё
npm run test:unit          # схемы валидации, санитизация, CSRF, пагинация, SQL-фильтры
npm run test:integration   # API целиком на настоящем MySQL
```

Интеграционные тесты сами поднимают временный MySQL (`mysql-memory-server`; первый запуск скачивает его несколько минут). В CI вместо него используется сервис MySQL из GitHub Actions (`TEST_DB_EXTERNAL=1`).

Что проверяют интеграционные тесты: регистрацию/вход/выход, одинаковый ответ на неверный пароль и неизвестную почту, хранение bcrypt-хеша, отказ поддельному JWT, CSRF, поиск/сортировку/пагинацию, SQL-инъекцию в поиске, XSS в отзывах, серверный пересчёт суммы заказа и списание остатка, нехватку товара, доступ по ролям (401/403) и CRUD в админке.

## Нагрузочное тестирование

Установите [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/), запустите проект в Docker и выполните:

```bash
k6 run -e BASE_URL=http://localhost:8080 k6/load.js                  # 20 → 50 пользователей, 2 минуты
k6 run -e BASE_URL=http://localhost:8080 -e PROFILE=stress k6/load.js # до 200 пользователей
```

Пороги: меньше 1% ошибок, 95% запросов быстрее 500 мс. Во время теста откройте дашборд Grafana: видно RPS, p95/p99 и ошибки.

## Мониторинг и логирование

- `GET /metrics` — метрики Prometheus: длительность запросов по маршрутам и статусам (`shyn_http_request_duration_seconds`), события входа (`shyn_auth_events_total`), заказы и выручка, память и event loop Node.js.
- Grafana автоматически подключает Prometheus и дашборд `monitoring/grafana/dashboards/shyn-api.json`.
- Логи — JSON в stdout (`docker compose logs -f app`). У каждого запроса есть `x-request-id`. Пароли, cookie и токены из логов вырезаются.
- Журнал действий пользователей — таблица `audit_log`, вкладка «Журнал» в админке.
- `GET /api/health` — проверка живости (используется в Docker HEALTHCHECK).

## Безопасность

| Угроза | Защита | Где |
|---|---|---|
| Кража паролей из базы | bcrypt (12 раундов, соль), пароль нигде не хранится | `server/src/routes/auth.js` |
| Перебор паролей | лимит 10 попыток за 15 минут с IP; одинаковый ответ и время для неизвестной почты | `routes/auth.js` |
| Кража сессии через XSS | JWT в httpOnly + SameSite=Strict cookie, недоступна JavaScript | `middleware/auth.js` |
| SQL-инъекции | только prepared statements с `?`; сортировка — из белого списка; LIMIT — проверенные числа | `server/src/db.js`, `routes/*.js` |
| XSS | sanitize-html на входе + DOMPurify на выходе; CSP без `unsafe-inline` (заголовок и meta) | `lib/sanitize.js`, `app.js`, `index.html` |
| CSRF | double-submit token (`X-CSRF-Token`) + SameSite=Strict | `middleware/csrf.js` |
| Подмена цены, повышение роли | сервер берёт цену из базы; лишние поля (`role`, `price`) отклоняются схемой | `lib/schemas.js` |
| Утечка внутренностей | ошибки 500 без стека и SQL; `x-powered-by` выключен; заголовки helmet | `middleware/error.js` |
| Секреты в коде | все пароли и ключи — переменные окружения, `.env` в `.gitignore` | `.env.example` |

## Деплой

Образ из `Dockerfile` — это сразу сайт и API, поэтому подходит любой хостинг Docker-контейнеров.

**Render** (бесплатный план):
1. MySQL у Render нет — создайте бесплатную базу на Aiven, Railway или TiDB Cloud и возьмите строку подключения.
2. Render → New → Web Service → этот репозиторий, Runtime: Docker.
3. Переменные окружения: `DATABASE_URL`, `DB_SSL=true`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
4. Health Check Path: `/api/health`.
5. Settings → Deploy Hook — скопируйте ссылку в секрет репозитория `RENDER_DEPLOY_HOOK_URL`. После этого каждый push в `main`, прошедший тесты, деплоится автоматически.

GitHub Pages (`deploy.yml`) по-прежнему публикует статическую копию: без сервера каталог берётся из `public/data/products.json`, а вход и заказы отключены.

## Руководство пользователя

- **Покупатель:** каталог → карточка товара → «В корзину» → «Оформить». Для оформления нужно войти (`👤 Войти` в шапке). История заказов — в личном кабинете. Отзыв может оставить только вошедший пользователь.
- **Администратор:** войдите под `ADMIN_EMAIL`, в шапке появится «⚙️ Админка».
  - «Сводка» — пользователи, товары, заказы, выручка, топ продаж.
  - «Товары» — поиск, сортировка, добавление, правка, удаление.
  - «Заказы» — фильтр по статусу, смена статуса (отмена возвращает товар на склад).
  - «Пользователи» — назначение администраторов.
  - «Журнал» — входы, неудачные попытки, заказы, изменения товаров.

## Авторство

- Форма оплаты основана на компоненте «Liquid Checkout» из Nimbus UI (автор — guglielmogiannattasio.it), переработанном под магазин.
- Фото товаров взяты из открытых библиотек со свободными лицензиями. Авторы и лицензии перечислены в [CREDITS.md](CREDITS.md).
