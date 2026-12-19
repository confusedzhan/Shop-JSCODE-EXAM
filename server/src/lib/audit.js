import { query } from '../db.js'
import { logger } from '../logger.js'

/** Журнал действий в таблице audit_log (виден в админ-панели). Ошибка журнала не ломает запрос */
export async function audit(req, action, details = null, userId = req.user?.id ?? null) {
  try {
    await query('INSERT INTO audit_log (user_id, action, details, ip) VALUES (?, ?, ?, ?)', [
      userId,
      action,
      details ? JSON.stringify(details) : null,
      req.ip ?? null,
    ])
  } catch (err) {
    logger.warn({ err, action }, 'audit log write failed')
  }
}
