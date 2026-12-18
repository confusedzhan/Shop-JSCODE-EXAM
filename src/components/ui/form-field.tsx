/**
 * FormField — поле формы: подпись, ввод и ошибка. Для type="password" — кнопка-глаз
 * «показать пароль» (иконки lucide-react). Используется на демо-страницах модулей 4 и 9.
 * Стили — обычный CSS (CSP style-src 'self' пропускает только файлы).
 */
import { useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import './form-field.css'

interface FormFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  type?: 'text' | 'email' | 'password'
  error?: string
}

export function FormField({ label, type = 'text', error, ...inputProps }: FormFieldProps) {
  const [show, setShow] = useState(false)
  const errorId = useId()
  const isPassword = type === 'password'

  return (
    <label className="field form-field">
      <span>{label}</span>
      <div className="form-field-input">
        <input
          {...inputProps}
          type={isPassword && show ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="form-field-eye"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={show}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {error && <span id={errorId} className="field-error">{error}</span>}
    </label>
  )
}
