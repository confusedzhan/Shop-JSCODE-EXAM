/** Пагинация: «‹ 1 2 … 7 ›». onChange получает номер страницы */
export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null
  const nums = []
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n)
    else if (nums.at(-1) !== '…') nums.push('…')
  }
  return (
    <nav className="pagination" aria-label="Страницы">
      <button type="button" className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Предыдущая страница">‹</button>
      {nums.map((n, i) =>
        n === '…' ? (
          <span key={`gap-${i}`} className="muted">…</span>
        ) : (
          <button key={n} type="button" className={n === page ? 'btn btn-small' : 'btn btn-ghost btn-small'} aria-current={n === page ? 'page' : undefined} onClick={() => onChange(n)}>
            {n}
          </button>
        ),
      )}
      <button type="button" className="btn btn-ghost btn-small" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Следующая страница">›</button>
    </nav>
  )
}
