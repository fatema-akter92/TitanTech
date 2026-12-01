import { useMemo } from 'react'

import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { useAuthStore } from '@/stores/authStore'
import { useCartStore } from '@/stores/cartStore'

import { useAddCartItem, useServerCart, useServerCartMutations } from './api'

/*
 * One cart for the UI, two storages underneath (FR-CRT-1).
 *
 * A guest's cart lives in localStorage via the Zustand store; an
 * authenticated shopper's lives on the server and is reached over
 * /cart/items/. LoginPage already bridges the two by POSTing /cart/merge/ and
 * dropping the local copy, so exactly one of them is live at any moment.
 *
 * Pages consume this facade and never branch on which one they are looking
 * at -- a cart line is a cart line. What the two sources cannot share is
 * money: neither the stored snapshot nor the server cart's own subtotal is
 * what gets rendered. The checkout quote is (see components/OrderTotals).
 */

function fromServerItem(item) {
  return {
    key: `s${item.id}`,
    itemId: item.id,
    variantId: item.variant_id,
    productName: item.product_name,
    productSlug: item.product_slug,
    variantLabel: item.variant_label,
    sku: item.sku,
    image: item.image,
    unitPrice: item.unit_price,
    quantity: item.quantity,
    maxStock: item.stock,
  }
}

function fromGuestItem(item) {
  return {
    key: `g${item.variantId}`,
    itemId: null,
    variantId: item.variantId,
    productName: item.productName,
    productSlug: item.productSlug,
    variantLabel: item.variantLabel,
    sku: item.sku,
    image: item.image,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    maxStock: item.maxStock,
  }
}

export function useCart() {
  const user = useAuthStore((s) => s.user)
  const authStatus = useAuthStore((s) => s.status)
  const isAuthed = Boolean(user)

  const guestItems = useCartStore((s) => s.items)
  const guestAdd = useCartStore((s) => s.add)
  const guestSetQuantity = useCartStore((s) => s.setQuantity)
  const guestRemove = useCartStore((s) => s.remove)
  const guestClear = useCartStore((s) => s.clear)

  // Both hooks run on every render regardless of mode; the query is gated by
  // `enabled` rather than by a conditional call.
  const serverCart = useServerCart(isAuthed)
  const serverAdd = useAddCartItem()
  const { setQuantity: serverSetQuantity, remove: serverRemove } =
    useServerCartMutations()

  const lines = useMemo(
    () =>
      isAuthed
        ? (serverCart.data?.items ?? []).map(fromServerItem)
        : guestItems.map(fromGuestItem),
    [isAuthed, serverCart.data, guestItems],
  )

  /*
   * The quote's request body, settled before it becomes a query key. The
   * serialised form is what gets debounced: an array literal is a new
   * reference on every render, and debouncing one would restart its own timer
   * forever and never settle.
   */
  const itemsKey = useMemo(
    () =>
      JSON.stringify(
        lines.map((line) => ({ variant_id: line.variantId, quantity: line.quantity })),
      ),
    [lines],
  )
  const settledItemsKey = useDebouncedValue(itemsKey, 300)
  const quoteItems = useMemo(() => JSON.parse(settledItemsKey), [settledItemsKey])

  /*
   * The only arithmetic in this file, and it is deliberately quarantined: a
   * placeholder shown while the first quote is in flight, rendered muted and
   * labelled "Estimated" by OrderTotals, and discarded the moment the server
   * answers. For a signed-in shopper it is not even client-side -- the server
   * cart carries its own subtotal.
   */
  const placeholderSubtotal = useMemo(() => {
    if (isAuthed) return serverCart.data?.subtotal ?? null
    if (!lines.length) return null
    return lines
      .reduce((sum, line) => sum + Number(line.unitPrice) * line.quantity, 0)
      .toFixed(2)
  }, [isAuthed, serverCart.data, lines])

  return {
    mode: isAuthed ? 'server' : 'guest',
    lines,
    quoteItems,
    placeholderSubtotal,
    // True while the settled key is still catching up, so the summary can say
    // "updating" instead of showing a figure for a cart that just changed.
    isSettling: itemsKey !== settledItemsKey,
    itemCount: lines.reduce((n, line) => n + line.quantity, 0),
    isEmpty: lines.length === 0,
    notices: serverCart.data?.notices ?? [],

    /*
     * The guest cart is synchronous, so only the server path can be loading --
     * but "is this a guest at all" is not known synchronously. The access
     * token lives in memory only, so on a cold load App.jsx has to call
     * bootstrap() and wait for /auth/refresh/ before anyone knows whether
     * there is a server cart to fetch. Until that settles, a signed-in shopper
     * reads as a guest with an empty localStorage cart.
     *
     * `idle` is the window before bootstrap() has even flipped the store to
     * `loading`, and it is the one that mattered: CheckoutPage redirects to
     * /cart on an empty cart, so hard-loading or refreshing /checkout bounced
     * a shopper who had items on the server. RequireAuth already treats both
     * states as unresolved; this is the same rule for guest-reachable pages.
     */
    isPending: isAuthed
      ? serverCart.isPending
      : authStatus === 'idle' || authStatus === 'loading',
    isError: isAuthed ? serverCart.isError : false,
    error: serverCart.error,
    refetch: serverCart.refetch,
    isMutating:
      serverSetQuantity.isPending || serverRemove.isPending || serverAdd.isPending,
    isAdding: serverAdd.isPending,

    /*
     * Add a variant to whichever cart is live.
     *
     * This exists because a page that reached past the facade for the *write*
     * while reading through it silently lost every add a signed-in shopper
     * made: `lines` comes from the server cart when authed, so an item pushed
     * into the guest store was never read back. Adding here rather than at the
     * call site is what stops the same mistake being made again.
     *
     * `item` is the guest cart's display snapshot (name, price, image); the
     * server path needs only the variant and the quantity, because it answers
     * with the whole cart and that response is what gets rendered. Returns a
     * promise so a caller can hold its confirmation until the write lands --
     * the guest path resolves immediately, since localStorage cannot fail the
     * way an out-of-stock POST can.
     */
    add(item, quantity = 1) {
      if (!isAuthed) {
        guestAdd(item, quantity)
        return Promise.resolve(null)
      }
      return serverAdd.mutateAsync({ variantId: item.variantId, quantity })
    },

    setQuantity(line, quantity) {
      const next = Math.max(1, quantity)
      if (isAuthed) serverSetQuantity.mutate({ itemId: line.itemId, quantity: next })
      else guestSetQuantity(line.variantId, next)
    },

    remove(line) {
      if (isAuthed) serverRemove.mutate({ itemId: line.itemId })
      else guestRemove(line.variantId)
    },

    /** Called after a successful placement -- the server empties its own. */
    clear() {
      if (!isAuthed) guestClear()
    },
  }
}
