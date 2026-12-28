import * as React from "react"

const MOBILE_BREAKPOINT = 768
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

/* one shared MediaQueryList for every subscriber — created lazily so
   importing this module never touches `window` during SSR */
let mql: MediaQueryList | null = null
function getMql(): MediaQueryList {
  if (!mql) mql = window.matchMedia(QUERY)
  return mql
}

function subscribe(onStoreChange: () => void) {
  const m = getMql()
  m.addEventListener("change", onStoreChange)
  return () => m.removeEventListener("change", onStoreChange)
}

/* useSyncExternalStore is the React-blessed way to read a media
   query: no effect-time setState, no cascading render, and the
   server snapshot keeps SSR/hydration consistent (false = desktop
   shell first, upgraded on the client). */
export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribe,
    () => getMql().matches,
    () => false,
  )
}
