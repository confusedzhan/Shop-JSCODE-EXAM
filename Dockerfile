# Один образ = фронтенд (React, собранный Vite) + REST API (Express).
# Сервер раздаёт собранный сайт и /api с одного адреса — удобно для Render/Railway и для CSP 'self'.

# ── 1. Сборка фронтенда ──
FROM node:22-alpine AS web
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

# ── 2. Зависимости сервера (только production) ──
FROM node:22-alpine AS deps
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# ── 3. Итоговый образ ──
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=3000 \
    STATIC_DIR=/app/public \
    SEED_DATA_DIR=/app/seed
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY server/db ./db
COPY --from=web /web/dist ./public
COPY public/data ./seed
# Не запускаем приложение от root
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Сначала создаём таблицы и стартовые данные (повторный запуск безопасен), потом запускаем API
CMD ["sh", "-c", "node db/init.js && node src/server.js"]
