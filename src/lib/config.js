// Вымышленный бренд и домен (настоящие бренды запрещены требованиями).
export const SHOP_NAME = 'Shyn'
export const SHOP_DOMAIN = 'shyn.shop.example'

// Путь к файлам из public/ с учётом base из vite.config.js
export const dataUrl = (file) => `${import.meta.env.BASE_URL}data/${file}`

export const CART_STORAGE_KEY = 'shyn.cart.v1'
export const MAX_QTY = 99
