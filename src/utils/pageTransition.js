// The hand-off between links and the page transition.
//
// SiteLink asks for a page change with requestPageTransition(). If the
// transition (PageTransition.jsx, mounted in SiteLayout) is on screen, it plays,
// navigates, waits for the new page to appear and finishes. Otherwise the link
// falls back to a plain navigation.
// PageLayout calls notifyPageShown() when a page appears, which is how the
// transition knows the new page is ready to be shown.

let playTransition = null
let resolvePageShown = null

// PageTransition registers the function that plays the transition.
// Returns a function that unregisters it.
export function registerPageTransition(play) {
  playTransition = play
  return () => {
    if (playTransition === play) playTransition = null
  }
}

// Returns true if the transition took over the navigation to `to`.
export function requestPageTransition(to) {
  if (!playTransition) return false
  return playTransition(to)
}

// Resolves when the next page appears (notifyPageShown), or after `maxWaitMs`,
// so a page that never reports in can never keep the transition stuck.
export function waitForPageShown(maxWaitMs) {
  return new Promise((resolve) => {
    const timerId = setTimeout(resolve, maxWaitMs)
    resolvePageShown = () => {
      clearTimeout(timerId)
      resolve()
    }
  })
}

export function notifyPageShown() {
  resolvePageShown?.()
  resolvePageShown = null
}
