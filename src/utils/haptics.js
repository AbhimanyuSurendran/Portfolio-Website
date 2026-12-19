import { prefersReducedMotion } from './mediaQueries'

// Short vibrations for phones, through the browser's Vibration API.
// Only Android browsers support it. On iPhones (every iOS browser) and on
// desktops every call quietly does nothing.

// Each pattern is how long to buzz in milliseconds; a list alternates buzz,
// pause, buzz, pause...
const PATTERNS = {
  tap: 8, // a light tick: a switch flipped, a theme picked
  thump: 28, // a hard landing: the glitch cut, the loader's photo drop
  glitch: [14, 30, 10, 24, 18, 40, 8], // stuttering, like the page-transition glitch bars
  success: [12, 60, 24], // something finished: the résumé download
}

export function haptic(patternName) {
  if (!('vibrate' in navigator)) return
  // Browsers block vibration until the visitor has tapped the page once (and
  // log a warning if asked anyway), so do not even ask before that.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  // Visitors who asked for less motion usually want a calmer site overall.
  if (prefersReducedMotion()) return
  navigator.vibrate(PATTERNS[patternName])
}
