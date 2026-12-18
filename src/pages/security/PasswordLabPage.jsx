import { useState } from 'react'
import PasswordStrength from '../../components/PasswordStrength.jsx'
import SecurityNote from '../../components/SecurityNote.jsx'
import { FormField } from '../../components/ui/form-field.tsx'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'

/** Модуль 4: стойкость пароля. Регистрации нет — пароль просто разбирается в браузере. */
export default function PasswordLabPage() {
  useDocumentTitle('Стойкость пароля')
  const [password, setPassword] = useState('')

  return (
    <div className="stack">
      <h1>Стойкость пароля</h1>
      <p className="lead">
        Введите любой пароль — он разбирается по шаблонам прямо в браузере: словарь частых паролей, даты, повторы,
        раскладка клавиатуры. Видно, чем формальная энтропия отличается от того, как считает атакующий.
      </p>

      <section className="card">
        <FormField
          label="Пароль для проверки"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="off"
          maxLength={128}
          placeholder="Например, qwerty2026"
        />
        <PasswordStrength password={password} />
      </section>

      <SecurityNote title="Что происходит с паролем">
        <ul>
          <li>Пароль живёт только в состоянии этой страницы и <strong>нигде не сохраняется</strong> — ни в localStorage, ни на сервере.</li>
          <li>Он никуда не отправляется — проверьте вкладку Network. Уйдёте со страницы — его не останется.</li>
          <li>Регистрации в магазине нет: базы данных нет, значит, и хранить аккаунты негде.</li>
        </ul>
      </SecurityNote>
    </div>
  )
}
