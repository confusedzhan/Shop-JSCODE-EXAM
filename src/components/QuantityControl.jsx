export default function QuantityControl({ value, max, onChange, label = 'Количество' }) {
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" className="qty-btn" onClick={() => onChange(value - 1)} aria-label="Уменьшить">−</button>
      <input
        className="qty-input"
        type="number"
        inputMode="numeric"
        min="1"
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value))
          if (Number.isFinite(n) && n >= 1) onChange(Math.min(n, max))
        }}
      />
      <button type="button" className="qty-btn" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Увеличить">+</button>
    </div>
  )
}
