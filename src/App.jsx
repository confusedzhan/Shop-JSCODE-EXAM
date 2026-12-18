import { HashRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { CartProvider } from './context/CartContext.jsx'
import { ProductsProvider } from './context/ProductsContext.jsx'
import CartPage from './pages/CartPage.jsx'
import CatalogPage from './pages/CatalogPage.jsx'
import CheckoutPage from './pages/CheckoutPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import OrderSuccessPage from './pages/OrderSuccessPage.jsx'
import ProductPage from './pages/ProductPage.jsx'
import BruteForceLabPage from './pages/security/BruteForceLabPage.jsx'
import PasswordLabPage from './pages/security/PasswordLabPage.jsx'
import PolicyPage from './pages/security/PolicyPage.jsx'
import SecurityPage from './pages/security/SecurityPage.jsx'
import XssLabPage from './pages/security/XssLabPage.jsx'

/**
 * HashRouter: адрес вида /#/cart. GitHub Pages раздаёт только статические файлы и не знает
 * маршрутов SPA, поэтому с BrowserRouter обновление /cart дало бы 404.
 * С хешем сервер всегда отдаёт index.html, а маршрут читает уже React Router.
 */
export default function App() {
  return (
    <HashRouter>
      <ProductsProvider>
        <CartProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<CatalogPage />} />
              <Route path="product/:id" element={<ProductPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="checkout" element={<CheckoutPage />} />
              <Route path="order/success" element={<OrderSuccessPage />} />
              <Route path="security" element={<SecurityPage />} />
              <Route path="security/xss" element={<XssLabPage />} />
              <Route path="security/policy" element={<PolicyPage />} />
              <Route path="security/password" element={<PasswordLabPage />} />
              <Route path="security/bruteforce" element={<BruteForceLabPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </CartProvider>
      </ProductsProvider>
    </HashRouter>
  )
}
