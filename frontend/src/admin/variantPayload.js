/**
 * Turn a variant form's string fields into the API's body.
 *
 * Shared by the create form (which sends variants inline with the product)
 * and the variant dialog on an existing product, so the two surfaces cannot
 * disagree about what a blank optional number means: omitted, never `""` and
 * never a coerced 0.
 *
 * `stock` rides along ONLY when `withStock` is set, which is only true at
 * creation. On an existing variant the API refuses a `stock` key outright
 * (422 STOCK_NOT_WRITABLE) -- movements go through the inventory ledger, and
 * this function is where that promise is kept on the client side.
 */
export function variantPayload(values, { withStock = false } = {}) {
  const payload = {
    sku: values.sku.trim(),
    option_label: values.option_label.trim(),
    price: values.price.trim(),
    compare_at_price: values.compare_at_price.trim() || null,
    is_active: values.is_active,
  }
  if (values.low_stock_threshold.trim()) {
    payload.low_stock_threshold = Number(values.low_stock_threshold)
  }
  if (values.weight_grams.trim()) payload.weight_grams = Number(values.weight_grams)
  if (withStock && values.stock?.trim()) payload.stock = Number(values.stock)
  return payload
}
