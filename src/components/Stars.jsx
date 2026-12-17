export default function Stars({ value }) {
  const rounded = Math.round(value)
  return (
    <span className="stars" aria-label={`Рейтинг ${value} из 5`}>
      {'★'.repeat(rounded)}
      <span className="stars-empty">{'★'.repeat(5 - rounded)}</span>
    </span>
  )
}
