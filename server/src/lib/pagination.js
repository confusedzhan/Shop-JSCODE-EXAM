/** Номер страницы и размер → LIMIT/OFFSET. Значения уже проверены схемой, но страхуемся ещё раз */
export function paginate(page = 1, limit = 12, maxLimit = 100) {
  const safeLimit = Math.min(Math.max(Math.trunc(Number(limit)) || 12, 1), maxLimit)
  const safePage = Math.max(Math.trunc(Number(page)) || 1, 1)
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit }
}

export function pageResult(items, total, { page, limit }) {
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) }
}
