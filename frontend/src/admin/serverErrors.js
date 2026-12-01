import { parseApiError } from '@/lib/api'

/*
 * Turning the API's error envelope into per-field messages.
 *
 * PRD §7.1 gives every failure one shape:
 *
 *   {"error": {"code": "SKU_TAKEN", "message": "...", "field": "sku"}}
 *
 * US-A2 asks for validation errors "shown per field", not one banner at the
 * top of the form. The envelope already names the field, so the only work
 * left is mapping that name onto a react-hook-form path -- which is why every
 * form in this route group names its inputs exactly as the API names them
 * (`category_id`, `warranty_months`, `low_stock_threshold`, ...). Identity
 * mapping is the whole point: a rename on either side shows up as a message
 * that lands on `root` instead of quietly landing on the wrong input.
 *
 * `root` is the deliberate fallback, not the default. It carries the errors
 * that genuinely belong to the request rather than to a field
 * (PRODUCT_REQUIRES_VARIANT before any variant exists, a 500, a dropped
 * connection), and every form renders it as an alert above the fields.
 */

export function isForbidden(error) {
  return error?.response?.status === 403
}

export function isNotFound(error) {
  return error?.response?.status === 404
}

/**
 * Restrict which server field names may become form paths.
 *
 * A whitelist rather than a pass-through: `setError` on an unregistered path
 * silently swallows the message, so an unknown field name has to fall back to
 * the root alert or the admin sees nothing at all.
 */
export function pathResolver(allowed) {
  const known = new Set(allowed)
  return (parsed) => (known.has(parsed.field) ? parsed.field : null)
}

/**
 * Attach a failed request to the form.
 *
 * Returns the parsed envelope so a caller can branch on `code` -- codes are
 * stable, messages are not (PRD §7.1).
 */
export function applyServerError(error, setError, resolvePath) {
  const parsed = parseApiError(error)
  const path = parsed.field && typeof resolvePath === 'function' ? resolvePath(parsed) : null
  setError(path || 'root', { type: 'server', message: parsed.message })
  return parsed
}

/*
 * The envelope reports one field name, and for an error inside a nested list
 * the backend contract (docs/api-contract-admin-catalogue.md) says price and
 * stock are validated in the service precisely so the name is `price` rather
 * than `variants`. What it still cannot say is *which* variant, because the
 * service validates them one at a time and raises on the first failure.
 *
 * SKU_TAKEN quotes the offending SKU in its message ("SKU 'X' is already in
 * use."), so that one can be pinned exactly. Otherwise: with a single variant
 * on the form there is only one candidate, and with several the honest answer
 * is the root alert rather than a red ring around an input that may well be
 * fine.
 */
const QUOTED = /'([^']+)'/

export function resolveVariantPath(parsed, variants) {
  const field = parsed.field
  if (!field) return null

  const quoted = QUOTED.exec(parsed.message || '')?.[1]
  if (quoted) {
    const index = variants.findIndex(
      (variant) => String(variant?.[field] ?? '').trim() === quoted,
    )
    if (index >= 0) return `variants.${index}.${field}`
  }

  if (variants.length === 1) return `variants.0.${field}`
  return null
}
