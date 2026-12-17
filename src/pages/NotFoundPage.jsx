import { Link } from 'react-router-dom'
import { EmptyState } from '../components/StatusView.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

export default function NotFoundPage() {
  useDocumentTitle('Страница не найдена')
  return (
    <EmptyState icon="🧭" title="Страница не найдена">
      <p className="muted">Похоже, вы сошли с маршрута.</p>
      <Link to="/" className="btn">В каталог</Link>
    </EmptyState>
  )
}
