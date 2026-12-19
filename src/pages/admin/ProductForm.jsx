import { useState } from 'react'
import { useProducts } from '../../context/ProductsContext.jsx'
import { api } from '../../lib/api.js'

const EMPTY = { id: '', title: '', category: '', price: '', stock: '', rating: '0', icon: '', image: '', color: '#334155', description: '', specs: '', link: '' }

function toForm(p) {
  if (!p) return EMPTY
  return { ...EMPTY, ...p, price: String(p.price), stock: String(p.stock), rating: String(p.rating ?? 0), image: p.image ?? '', link: p.link ?? '', specs: (p.specs ?? []).join('\n') }
}

/** Проверка в браузере (подсказки), окончательная — на сервере (схема productSchema) */
function validate(v, isNew) {
  const e = {}
  if (isNew && !/^[a-z0-9-]{1,20}$/i.test(v.id)) e.id = 'Артикул: латиница, цифры и дефис, до 20 символов'
  if (v.title.trim().length < 2) e.title = 'Название — минимум 2 символа'
  if (v.category.trim().length < 2) e.category = 'Укажите категорию'
  if (!/^\d+$/.test(v.price)) e.price = 'Цена — целое неотрицательное число'
  if (!/^\d+$/.test(v.stock)) e.stock = 'Остаток — целое неотрицательное число'
  if (!(Number(v.rating) >= 0 && Number(v.rating) <= 5)) e.rating = 'Рейтинг от 0 до 5'
  if (v.description.trim().length < 10) e.description = 'Описание — минимум 10 символов'
  if (v.link && !/^https?:\/\//i.test(v.link)) e.link = 'Только http(s)-ссылка'
  return e
}

export default function ProductForm({ product, onCancel, onSaved }) {
  const isNew = !product
  const { categories } = useProducts()
  const [values, setValues] = useState(() => toForm(product))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const field = (name) => ({ name, value: values[name], onChange: (e) => {
      setValues((v) => ({ ...v, [name]: e.target.value }))
      setErrors((errs) => (errs[name] ? { ...errs, [name]: undefined } : errs))
    }, 'aria-invalid': Boolean(errors[name]) })
  const err = (name) => errors[name] && <span className="field-error">{errors[name]}</span>

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(values, isNew)
    setErrors(found)
    if (Object.keys(found).length) return
    const body = {
      title: values.title.trim(),
      category: values.category.trim(),
      price: Number(values.price),
      stock: Number(values.stock),
      rating: Number(values.rating),
      icon: values.icon.trim(),
      image: values.image.trim() || null,
      color: values.color,
      description: values.description.trim(),
      specs: values.specs.split('\n').map((s) => s.trim()).filter(Boolean),
      link: values.link.trim() || null,
    }
    setBusy(true)
    try {
      const saved = isNew
        ? await api('/products', { method: 'POST', body: { id: values.id.trim(), ...body } })
        : await api(`/products/${encodeURIComponent(product.id)}`, { method: 'PUT', body })
      onSaved(saved)
    } catch (ex) {
      setErrors(Object.keys(ex.fields ?? {}).length ? ex.fields : { form: ex.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>{isNew ? 'Новый товар' : `Товар ${product.id}`}</h2>
      <div className="form-row">
        {isNew && <label className="field"><span>Артикул</span><input {...field('id')} maxLength={20} placeholder="p-701" />{err('id')}</label>}
        <label className="field grow"><span>Название</span><input {...field('title')} maxLength={120} />{err('title')}</label>
      </div>
      <div className="form-row">
        <label className="field">
          <span>Категория</span>
          <input {...field('category')} list="admin-categories" maxLength={60} />
          <datalist id="admin-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          {err('category')}
        </label>
        <label className="field"><span>Цена, ₸</span><input {...field('price')} inputMode="numeric" />{err('price')}</label>
        <label className="field"><span>Остаток</span><input {...field('stock')} inputMode="numeric" />{err('stock')}</label>
        <label className="field"><span>Рейтинг</span><input {...field('rating')} inputMode="decimal" />{err('rating')}</label>
      </div>
      <div className="form-row">
        <label className="field"><span>Иконка (эмодзи)</span><input {...field('icon')} maxLength={16} />{err('icon')}</label>
        <label className="field"><span>Картинка</span><input {...field('image')} placeholder="products/p-701.webp" maxLength={255} />{err('image')}</label>
        <label className="field"><span>Цвет</span><input {...field('color')} type="color" />{err('color')}</label>
      </div>
      <label className="field"><span>Описание</span><textarea {...field('description')} rows={3} maxLength={2000} />{err('description')}</label>
      <label className="field"><span>Характеристики (по одной в строке)</span><textarea {...field('specs')} rows={4} />{err('specs')}</label>
      <label className="field"><span>Ссылка производителя</span><input {...field('link')} placeholder="https://…" maxLength={255} />{err('link')}</label>
      {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
      <div className="buy-row">
        <button className="btn" type="submit" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>Отмена</button>
      </div>
    </form>
  )
}
