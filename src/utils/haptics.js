import { prefersReducedMotion } from './mediaQueries'

// Short vibrations for phones, through the browser's Vibration API.
// Only Android browsers support it. On iPhones (every iOS browser) and on
// desktops every call quietly does nothing.

// Each pattern is how long to buzz in milliseconds; a list alternates buzz,
// pause, buzz, pause...
const PATTERNS = {
  tap: 8, // a light tick: a switch flipped, a theme picked
  thump: 28, // a hard hit: the glitch cut, the loader lifting away
  glitch: [14, 30, 10, 24, 18, 40, 8], // stuttering, like the page-transition glitch bars
  success: [12, 60, 24], // something finished: the résumé download
}

// The phone supports vibration and the visitor has not asked for less motion
// (they usually want a calmer site overall).
function canVibrate() {
  return 'vibrate' in navigator && !prefersReducedMotion()
}

// Browsers block vibration until the visitor has tapped the page once (and log
// a warning if asked anyway), so nothing asks before that.
function hasBeenTapped() {
  return !navigator.userActivation || navigator.userActivation.hasBeenActive
}

export function haptic(patternName) {
  if (!canVibrate() || !hasBeenTapped()) return
  navigator.vibrate(PATTERNS[patternName])
}

// A continuous rumble, until the returned function is called. Phones cannot
// change how strong a vibration is, only switch it on and off, so strength is
// faked by how much of each short cycle the motor is on: about 15% of the
// cycle at strength 0, about 95% (an almost solid buzz) at strength 1.
// getStrength() is asked every cycle, so the rumble can build up.
// If the visitor has not tapped the page yet, the rumble waits and starts on
// their first tap.
const RUMBLE_CYCLE_MS = 120

export function startRumble(getStrength) {
  if (!canVibrate()) return () => {}
  const timerId = setInterval(() => {
    if (!hasBeenTapped()) return
    const strength = Math.min(1, Math.max(0, getStrength()))
    navigator.vibrate(Math.round(RUMBLE_CYCLE_MS * (0.15 + 0.8 * strength)))
  }, RUMBLE_CYCLE_MS)
  return () => {
    clearInterval(timerId)
    if (hasBeenTapped()) navigator.vibrate(0) // stop any buzz still running
  }
}
