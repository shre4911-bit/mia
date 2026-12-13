/**
 * @param {string} value
 * @returns {{ valid: true, value: number | null } | { valid: false }}
 */
export function parseOptionalPrice(value) {
  if (value.trim() === '') return { valid: true, value: null }

  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0) return { valid: false }

  return { valid: true, value: amount }
}

/**
 * @param {number | string | null | undefined} value
 * @returns {string | null}
 */
export function formatPrice(value) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return null

  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) return null

  return `$${amount.toFixed(2)}`
}
