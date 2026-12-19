import { HttpError } from '../lib/errors.js'

/**
 * Проверка входных данных схемой zod. Результат кладётся в req.valid[source]:
 * в Express 5 req.query только для чтения, и так обработчики видят уже очищенные данные.
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {})
    if (!result.success) {
      const fields = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_'
        fields[key] ??= issue.code === 'unrecognized_keys' ? `Лишние поля: ${issue.keys.join(', ')}` : issue.message
      }
      return next(new HttpError(422, 'Проверьте введённые данные', { fields }))
    }
    req.valid = { ...req.valid, [source]: result.data }
    next()
  }
}
