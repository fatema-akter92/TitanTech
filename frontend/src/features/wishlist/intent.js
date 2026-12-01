/*
 * FR-WSH-4: a wishlist click while signed out prompts login, and the add
 * completes once authentication succeeds.
 *
 * The intended product is parked in sessionStorage rather than in React state
 * because sign-in is a full navigation away and back, and rather than in
 * localStorage because the intent is worth exactly one visit -- a product a
 * shopper wanted to save last Tuesday should not silently appear on their
 * wishlist today.
 *
 * Every access is wrapped: a browser with site data blocked throws on the
 * accessor itself, and losing the intent must degrade to "the add did not
 * happen", never to a crash on the login page.
 */
const KEY = 'wishlist-intent'

export function rememberWishlistIntent(productId) {
  try {
    sessionStorage.setItem(KEY, String(productId))
  } catch {
    // No storage: the shopper signs in and taps the heart again.
  }
}

/** Read and clear in one step, so a replay can never run twice. */
export function takeWishlistIntent() {
  try {
    const raw = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    const productId = Number.parseInt(raw ?? '', 10)
    return Number.isFinite(productId) ? productId : null
  } catch {
    return null
  }
}
