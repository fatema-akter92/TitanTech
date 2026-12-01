import { useEffect } from 'react'

import { useAuthStore } from '@/stores/authStore'

import { useWishlistMutations } from './api'
import { takeWishlistIntent } from './intent'

/*
 * The second half of FR-WSH-4: complete the parked add once the shopper is
 * authenticated.
 *
 * Mounted once in StorefrontLayout rather than inside WishlistButton, because
 * the button that recorded the intent is on the page the shopper *left* --
 * by the time login succeeds it is long unmounted, and a replay that only
 * runs where a heart happens to be rendered would never run at all.
 *
 * takeWishlistIntent clears as it reads, so a re-render, a second layout
 * mount or a token refresh cannot replay the same add twice; the endpoint is
 * idempotent regardless.
 */
export function useWishlistIntentReplay() {
  const user = useAuthStore((s) => s.user)
  const { add } = useWishlistMutations()
  const addToWishlist = add.mutate

  useEffect(() => {
    if (!user) return
    const productId = takeWishlistIntent()
    if (productId != null) addToWishlist(productId)
  }, [user, addToWishlist])
}
