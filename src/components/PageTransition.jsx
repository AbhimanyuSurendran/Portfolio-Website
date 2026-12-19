import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NAV_LINKS } from '../data/navLinks'
import { registerPageTransition, waitForPageShown } from '../utils/pageTransition'
import { haptic } from '../utils/haptics'

const BREAK_MS = 260 // the old page glitches harder and harder
const HOLD_MS = 200 // the glitched page name stays up this long once the new page is ready
const SETTLE_MS = 280 // the new page glitches less and less until it is clean
const MAX_PAGE_WAIT_MS = 4000 // never keep the cut on screen longer than this for a slow page
// Glitch bars: thin full-width strips that jump around the screen. Each kind
// changes what is under it differently (see .glitch-bar in page-transition.css).
const BAR_KINDS = ['invert', 'red', 'cyan', 'contrast', 'invert', 'cyan', 'red', 'contrast', 'invert', 'red']
const MAX_BAR_HEIGHT = 70 // px, at full strength
const MAX_BAR_SHIFT = 40 // px a bar slides sideways, at full strength

// A number from -1 to 1, for the random jumps of a glitch.
function randomSign() {
  return Math.random() * 2 - 1
}

// Page-to-page transition, mounted once in SiteLayout. When a SiteLink asks
// for a page change (utils/pageTransition.js):
//   1. breaking: the site glitches harder and harder: bars that invert or
//                tint the colours flash across the screen;
//   2. title:    a hard cut to a dark frame with scan lines and the destination's
//                name glitching; under it the router opens the new page and the
//                transition waits until that page has appeared;
//   3. settling: the cut disappears and the new page glitches less and less
//                until it is clean.
// The glitch is written straight to the bars every frame (React state would
// re-render the whole transition 60 times a second). It deliberately leaves the
// page itself alone: filtering or shaking a whole page (tall, full of glass
// blur) makes the browser re-draw all of it, and frames took up to a second.
// Only pages in the menu (NAV_LINKS) get the transition; other links navigate normally.
export default function PageTransition() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('idle') // 'idle' | 'breaking' | 'title' | 'settling'
  // Which page we are going to, and a count that restarts the title animation each time.
  const [destination, setDestination] = useState({ label: '', number: '', run: 0 })
  const isBusyRef = useRef(false)
  const barRefs = useRef([])
  // The router gives a new navigate function after every page change. Keeping
  // the latest one in a ref lets the transition below be set up only once:
  // restarting it mid-transition would cancel its timers halfway.
  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  })

  useEffect(() => {
    const timerIds = []
    let frameId = null
    const wait = (ms) => new Promise((resolve) => timerIds.push(setTimeout(resolve, ms)))

    // Sets the glitch strength (0 = clean, 1 = full). Each call also gives the
    // bars new random places, so calling it every frame makes them jump.
    // The stronger the glitch, the more bars show and the taller they are.
    function setGlitch(strength) {
      barRefs.current.forEach((bar) => {
        if (!bar) return // already gone (unmounting)
        const isShown = Math.random() < strength * 0.9
        bar.style.opacity = isShown ? '1' : '0'
        if (!isShown) return
        bar.style.top = (Math.random() * 100).toFixed(1) + '%'
        bar.style.height = (2 + Math.random() * strength * MAX_BAR_HEIGHT).toFixed(0) + 'px'
        bar.style.transform = `translateX(${(randomSign() * strength * MAX_BAR_SHIFT).toFixed(0)}px)`
      })
    }

    // Moves the glitch strength from `from` to `to` over `ms`, jumping every frame.
    function rampGlitch(from, to, ms) {
      return new Promise((resolve) => {
        const startTime = performance.now()
        function frame(now) {
          const progress = Math.min((now - startTime) / ms, 1)
          setGlitch(from + (to - from) * progress)
          if (progress < 1) frameId = requestAnimationFrame(frame)
          else resolve()
        }
        frameId = requestAnimationFrame(frame)
      })
    }

    async function runTransition(to) {
      haptic('glitch') // phones: a stuttering buzz with the bars
      setPhase('breaking')
      await rampGlitch(0.15, 1, BREAK_MS)

      setPhase('title')
      haptic('thump') // the hard cut
      // Start listening before navigating: an already-downloaded page appears immediately.
      const pageShown = waitForPageShown(MAX_PAGE_WAIT_MS)
      navigateRef.current(to)
      await pageShown
      await wait(HOLD_MS)

      setPhase('settling')
      await rampGlitch(1, 0, SETTLE_MS)

      cleanUp()
      setPhase('idle')
    }

    function cleanUp() {
      setGlitch(0)
      isBusyRef.current = false
    }

    // Decides right away (the link needs to know whether to navigate itself),
    // then plays the transition in the background.
    function play(to) {
      if (isBusyRef.current) return true // already running: ignore the extra click
      const linkIndex = NAV_LINKS.findIndex((link) => link.to === to)
      if (linkIndex === -1) return false

      isBusyRef.current = true
      setDestination((current) => ({
        label: NAV_LINKS[linkIndex].label,
        number: `${String(linkIndex + 1).padStart(2, '0')} / ${String(NAV_LINKS.length).padStart(2, '0')}`,
        run: current.run + 1,
      }))
      runTransition(to)
      return true
    }

    const unregister = registerPageTransition(play)
    return () => {
      unregister()
      timerIds.forEach(clearTimeout)
      cancelAnimationFrame(frameId)
      cleanUp()
    }
  }, [])

  return (
    <div className={`page-glitch is-${phase}`} aria-hidden="true">
      <div className="glitch-scanlines"></div>

      {/* key: a new title element each time, so its animations start again. */}
      <div className="glitch-title" key={destination.run}>
        <span className="glitch-number">{destination.number}</span>
        <p className="glitch-name" data-text={destination.label}>
          {destination.label}
        </p>
      </div>

      {/* Glitch bars, over everything (the site and the cut). */}
      <div className="glitch-bars">
        {BAR_KINDS.map((kind, index) => (
          <span
            key={index}
            className={`glitch-bar is-${kind}`}
            ref={(element) => {
              barRefs.current[index] = element
            }}
          ></span>
        ))}
      </div>
    </div>
  )
}
