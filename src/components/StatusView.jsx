// Общие состояния загрузки: loading, error и empty

export function Loading({ text = 'Загрузка…' }) {
  return (
    <div className="status" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="status status-error" role="alert">
      <p className="status-icon" aria-hidden="true">⚠️</p>
      <p><strong>Не удалось загрузить данные.</strong></p>
      {message && <p className="muted">{message}</p>}
      {onRetry && <button className="btn" onClick={onRetry}>Повторить</button>}
    </div>
  )
}

export function EmptyState({ icon = '📭', title, children }) {
  return (
    <div className="status">
      <p className="status-icon" aria-hidden="true">{icon}</p>
      <p><strong>{title}</strong></p>
      {children}
    </div>
  )
}
