import { useStore } from './store'

/**
 * Previewing midnight is only for the site's owner. It unlocks when the page is
 * opened with the private word after the #. Only the word's SHA-256 is kept
 * here, because this repository is public.
 */
const KEY_HASH = '0743d424067433e31b3745e5fd443a28739fd059edfd6fcf219c0a68218cc6d6'

async function check() {
  const word = decodeURIComponent(window.location.hash.slice(1))
  if (!word || !window.crypto?.subtle) return
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word))
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  if (hex !== KEY_HASH) return
  useStore.getState().set({ owner: true })
  // Take the word out of the address bar, so sharing the page does not share it.
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
}

export function watchOwnerKey() {
  const run = () => void check().catch(() => {})
  run()
  window.addEventListener('hashchange', run)
}
