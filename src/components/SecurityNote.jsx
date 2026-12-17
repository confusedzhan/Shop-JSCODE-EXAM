// Плашка с честным описанием ограничений модуля защиты
export default function SecurityNote({ title = 'Ограничения', children, tone = 'info' }) {
  return (
    <aside className={`note note-${tone}`}>
      <p className="note-title">{tone === 'warn' ? '⚠️' : '🛡️'} {title}</p>
      <div className="note-body">{children}</div>
    </aside>
  )
}
