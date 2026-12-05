import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import SiteLink from './SiteLink'
import { NAV_LINKS } from '../data/navLinks'
import { prefersReducedMotion } from '../utils/mediaQueries'

// One line-drawn icon per page, keyed by the page's address (24 x 24 grid).
const ICONS = {
  '/home': (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5.5 10v9.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V10" />
    </>
  ),
  '/projects': (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  '/skills': <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />,
  '/certificates': (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m8.8 13.7-1.3 7 4.5-2.5 4.5 2.5-1.3-7" />
    </>
  ),
  '/publications': (
    <>
      <path d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2Z" />
      <path d="M12 6.5v13" />
    </>
  ),
  '/about': (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6" />
    </>
  ),
}

// Navigation bar fixed to the bottom of the screen on phones and tablets
// (bottom-nav.css shows it below 1024px, where the desktop menu in the header
// is hidden). The page you are on is a wider slot that shows its name; the
// other pages are icon-only, which is what lets six pages fit on a small screen.
// A single glass "lens" glides to the current page's slot. The CSS places it from
// the page's position in the list (--active-index), so no measuring is needed.
// A soft spotlight follows the finger (or the cursor) across the bar while it is
// touched, and fades out when it is released.
// Each link still has its name as an aria-label for screen readers.
export default function BottomNav() {
  const { pathname } = useLocation()
  const activeIndex = NAV_LINKS.findIndex((link) => link.to === pathname)
  const navRef = useRef(null)
  const spotRef = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion()) return

    const nav = navRef.current
    const spot = spotRef.current
    // Measured once when the finger arrives, not on every move: reading sizes
    // while the page is being touched would force a layout each time.
    let navLeft = 0
    let navTop = 0
    let spotRadius = 0
    let isLit = false
    let frameId = null

    function moveSpotTo(event) {
      const x = event.clientX - navLeft - spotRadius
      const y = event.clientY - navTop - spotRadius
      spot.style.transform = `translate3d(${x}px, ${y}px, 0)`
    }

    function lightUp(event) {
      const box = nav.getBoundingClientRect()
      navLeft = box.left
      navTop = box.top
      spotRadius = spot.offsetWidth / 2
      moveSpotTo(event) // placed first, so the glow fades in where the finger is instead of sliding in
      if (isLit) return
      isLit = true
      frameId = requestAnimationFrame(() => spot.classList.add('is-lit'))
    }

    function fadeOut() {
      isLit = false
      cancelAnimationFrame(frameId)
      spot.classList.remove('is-lit')
    }

    function handlePointerMove(event) {
      if (isLit) moveSpotTo(event)
    }
    // A mouse stays "over" the bar after a click; a finger does not stay after it lifts.
    function handlePointerUp(event) {
      if (event.pointerType === 'touch') fadeOut()
    }

    nav.addEventListener('pointerenter', lightUp)
    nav.addEventListener('pointerdown', lightUp)
    nav.addEventListener('pointermove', handlePointerMove, { passive: true })
    nav.addEventListener('pointerup', handlePointerUp)
    nav.addEventListener('pointercancel', fadeOut)
    nav.addEventListener('pointerleave', fadeOut)
    return () => {
      nav.removeEventListener('pointerenter', lightUp)
      nav.removeEventListener('pointerdown', lightUp)
      nav.removeEventListener('pointermove', handlePointerMove)
      nav.removeEventListener('pointerup', handlePointerUp)
      nav.removeEventListener('pointercancel', fadeOut)
      nav.removeEventListener('pointerleave', fadeOut)
      cancelAnimationFrame(frameId)
    }
  }, [])

  return (
    <nav className="bottom-nav" aria-label="Main" style={{ '--active-index': activeIndex }} ref={navRef}>
      {/* Clipped to the rounded bar, so the glow never spills outside it. */}
      <span className="bottom-nav-glow" aria-hidden="true">
        <i className="bottom-nav-spot" ref={spotRef}></i>
      </span>
      <ul>
        <span className="bottom-nav-lens" aria-hidden="true"></span>
        {NAV_LINKS.map((link) => {
          const isActive = link.to === pathname
          return (
            <li key={link.to} className={isActive ? 'is-active' : undefined}>
              <SiteLink to={link.to} aria-label={link.label} aria-current={isActive ? 'page' : undefined}>
                <svg className="bottom-nav-icon" viewBox="0 0 24 24" aria-hidden="true">
                  {ICONS[link.to]}
                </svg>
                <span className="bottom-nav-label">{link.label}</span>
              </SiteLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
