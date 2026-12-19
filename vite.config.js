import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// В dev-режиме Vite и плагин React вставляют свои inline-скрипты (HMR, React Refresh),
// которые наша CSP заблокировала бы. Поэтому meta-тег CSP убирается ТОЛЬКО при `npm run dev`.
// В сборке (`npm run build`) политика остаётся в index.html как есть — её и проверяют.
function stripCspInDev() {
  return {
    name: 'strip-csp-in-dev',
    apply: 'serve',
    transformIndexHtml(html) {
      return html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, '')
    },
  }
}

export default defineConfig({
  // Относительный base: сборка работает на GitHub Pages в любой папке (/<repo>/) и на Netlify.
  // Маршрутизация через HashRouter, поэтому обновление внутренней страницы не даёт 404.
  base: './',
  plugins: [react(), stripCspInDev()],
  // В режиме разработки запросы /api и /metrics уходят на Express-сервер (папка server/, порт 3000)
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
