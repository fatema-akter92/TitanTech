/*
 * The order reference the browser left with, remembered across the round trip
 * to SSLCommerz.
 *
 * A payment handover is a full page navigation to another origin and back, so
 * everything this app holds in memory -- the query cache, router state, the
 * access token -- is gone by the time the customer returns. The gateway does
 * echo `tran_id` back, but only on the redirect it controls, and whether that
 * parameter survives to the SPA depends on how the return is wired. The return
 * screen must not be the thing that breaks when it does not.
 *
 * Exactly one value is stashed: the order reference. Not the email, not the
 * amount, not a token. A reference is the same capability the confirmation URL
 * already carries in plain sight, and every figure the return screen shows is
 * read back from the server, not from here.
 *
 * sessionStorage rather than localStorage: this is scoped to one tab's trip to
 * the gateway and has no business outliving it. Every access is wrapped --
 * a browser in private mode can throw on the property itself, and a payment
 * return screen that crashes is worse than one that has forgotten a reference.
 */

const KEY = 'titantech:pending-payment-reference'

/*
 * Mirrors the pattern the server applies to a reference before it will echo
 * one back (apps/payments/services/payments.py). A reference arrives here from
 * a URL anyone can type, and it goes straight back out into a request path, so
 * anything that does not look like one of ours is dropped rather than used.
 */
const REFERENCE_PATTERN = /^[A-Za-z0-9-]{1,24}$/

export function isPaymentReference(value) {
  return REFERENCE_PATTERN.test(String(value ?? '').trim())
}

/** Called just before the browser is handed to the gateway. */
export function rememberPendingPayment(reference) {
  if (!isPaymentReference(reference)) return
  try {
    window.sessionStorage.setItem(KEY, String(reference).trim())
  } catch {
    // Storage denied. The return screen falls back to the URL, and failing
    // that says so honestly rather than guessing.
  }
}

export function readPendingPayment() {
  try {
    const stored = window.sessionStorage.getItem(KEY)
    return isPaymentReference(stored) ? stored.trim() : ''
  } catch {
    return ''
  }
}

export function forgetPendingPayment() {
  try {
    window.sessionStorage.removeItem(KEY)
  } catch {
    // Nothing to do: the value expires with the tab regardless.
  }
}
