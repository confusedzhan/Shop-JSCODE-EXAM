# REST API магазина Shyn

Базовый адрес: `/api` (тот же домен, что и сайт). Формат — JSON.

## Общие правила

- **Аутентификация** — httpOnly-cookie `shyn_token` (JWT, 2 часа), её ставят `register` и `login`.
- **CSRF** — для `POST`, `PUT`, `PATCH`, `DELETE` нужен заголовок `X-CSRF-Token` со значением cookie `shyn_csrf`. Cookie выдаётся на любой `GET /api/...`.
- **Ошибки** — всегда в одном формате:

```json
{ "error": { "code": "validation_error", "message": "Проверьте введённые данные", "fields": { "email": "Похоже, в адресе ошибка" } } }
```

| Код | Когда |
|---|---|
| 400 | некорректный JSON |
| 401 | не выполнен вход / неверный пароль |
| 403 | нет прав (не админ) или неверный CSRF-токен (`code: csrf`) |
| 404 | ресурс не найден |
| 409 | дубликат (почта, артикул) или нет товара на складе (`code: out_of_stock`) |
| 422 | ошибка валидации, подробности в `fields` |
| 429 | слишком много попыток входа (10 за 15 минут с IP) |
| 500 | внутренняя ошибка (подробности только в логах сервера) |

- **Списки с пагинацией** возвращают `{ items, total, page, limit, pages }`.

## Аутентификация

| Метод | Путь | Тело | Ответ |
|---|---|---|---|
| GET | `/auth/me` | — | `{ user \| null, csrfToken }` |
| POST | `/auth/register` | `{ name, email, password }` | 201 `{ user }` + cookie |
| POST | `/auth/login` | `{ email, password }` | 200 `{ user }` + cookie |
| POST | `/auth/logout` | — | 204, cookie удалена |

Пароль: 8–72 символа. `user` = `{ id, name, email, role: "user" \| "admin", createdAt }`.

## Каталог

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/products` | все | список с поиском, фильтрами, сортировкой и пагинацией |
| GET | `/products/:id` | все | один товар |
| POST | `/products` | админ | создать товар |
| PUT | `/products/:id` | админ | изменить (любые поля, кроме `id`) |
| DELETE | `/products/:id` | админ | удалить; если товар есть в заказах — только обнулить остаток |
| GET | `/categories` | все | `[{ name, count }]` |

Параметры `GET /products`:

| Параметр | Пример | Описание |
|---|---|---|
| `q` | `верёвка` | поиск по названию, описанию и категории (до 60 символов) |
| `category` | `Лыжи` | точное название категории |
| `inStock` | `1` | только в наличии |
| `minPrice`, `maxPrice` | `10000` | диапазон цены, ₸ |
| `sort` | `popular` | `popular`, `cheap`, `expensive`, `name`, `new` |
| `page`, `limit` | `2`, `12` | страница (с 1) и размер (до 100) |

Пример:

```bash
curl "http://localhost:8080/api/products?q=лыжи&sort=cheap&page=1&limit=5"
```

Товар:

```json
{ "id": "p-101", "title": "Динамическая верёвка «Туюксу 9.8»", "category": "Верёвки", "price": 74900,
  "rating": 4.8, "stock": 8, "icon": "🪢", "image": "products/p-101.webp", "color": "#0f766e",
  "description": "…", "specs": ["Диаметр: 9,8 мм"], "link": "https://brand.example/tuyuksu-98" }
```

## Отзывы

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/products/:id/reviews?page=&limit=` | все | отзывы товара, новые сверху |
| POST | `/products/:id/reviews` | вошедшие | `{ rating: 1..5, html }`; HTML очищается (разрешены `b i u em strong p br ul ol li blockquote`) |
| DELETE | `/reviews/:id` | админ | удалить отзыв |

## Заказы

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/orders` | вошедшие | оформить заказ |
| GET | `/orders/my?page=&limit=` | вошедшие | мои заказы |

Тело `POST /orders`:

```json
{ "name": "Айгерим Сейткали", "phone": "+7 701 123-45-67", "city": "Алматы",
  "card": "4242 4242 4242 4242", "items": [{ "id": "p-101", "qty": 2 }] }
```

Цена и сумма считаются на сервере по базе, остаток списывается в транзакции. Принимаются только тестовые карты, сохраняются только 4 последние цифры.

## Админ-панель (`role = admin`)

| Метод | Путь | Описание |
|---|---|---|
| GET | `/admin/stats` | счётчики, выручка, топ-5 товаров |
| GET | `/admin/users?q=&page=` | пользователи (поиск по имени и почте) |
| PATCH | `/admin/users/:id` | `{ role: "user" \| "admin" }` (свою роль менять нельзя) |
| GET | `/admin/orders?q=&status=&page=` | все заказы |
| PATCH | `/admin/orders/:publicId` | `{ status: "paid" \| "shipped" \| "done" \| "cancelled" }`; отмена возвращает товар на склад |
| GET | `/admin/audit?q=&page=` | журнал действий (вход, неудачный вход, заказы, правки товаров…) |

## Служебные

| Путь | Описание |
|---|---|
| `GET /api/health` | `{ status, db, uptime }`, 503 если база недоступна |
| `GET /metrics` | метрики для Prometheus |
