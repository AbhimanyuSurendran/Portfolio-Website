import { useEffect, useRef, useState } from 'react'
import { hasFinePointer, prefersReducedMotion } from '../utils/mediaQueries'
import { assetUrl } from '../utils/assetUrl'
import TypeWall from '../components/TypeWall'
import { haptic, startRumble } from '../utils/haptics'
import preloaderCss from '../styles/preloader.css?inline'

const MIN_SHOW_MS = 900 // the posters always get to shuffle a few times
const COUNTER_CATCH_UP = 0.12 // share of the gap to its target the counter closes every 1/60 s
const MAX_FONT_WAIT_MS = 1200 // a slow font server must not hold the loader up (the page swaps fonts in later)
const WAITING_PERCENT = 88 // the counter stops here until everything is really ready
const EXIT_MS = 750 // must cover the panel lift in preloader.css (0.1s delay + 0.65s)
const LOGO_URL = assetUrl('title_logo.png')

// The posters are "dealt" faster and faster: the first stays FIRST_FRAME_MS,
// each next one a little shorter (x FRAME_SPEED_UP), never below FASTEST_FRAME_MS.
const FIRST_FRAME_MS = 200
const FRAME_SPEED_UP = 0.85
const FASTEST_FRAME_MS = 90
// When loading is done: a short pause, then the photo drops onto the stack.
const PHOTO_BEAT_MS = 80
const PHOTO_DROP_MS = 500 // must match photoDrop in preloader.css
// The photo's flight into the Home page's photo frame during the exit.
const FLIGHT_MS = 650 // same length as the panel lift
const FLIGHT_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)' // same ease as the panel lift
// Home's photo frame, and how round its corners are (border-radius: 30% in home.css).
const HOME_PHOTO_SELECTOR = '.profile-container ul'
const HOME_PHOTO_RADIUS = 0.3
// Speed of the sliding word rows in the background (see TypeWall.jsx): it
// climbs from drifting to fast with the counter, then races on exit.
const WALL_DRIFT = 0.3
const WALL_FAST = 1.5
const WALL_RACE = 7

const NAME_WORDS = ['Abhimanyu', 'Surendran']
const ROLE = 'Full-Stack Developer'
const CURRENT_YEAR = new Date().getFullYear()

// Project posters shuffled while the site loads (all ~35-70 KB), then the
// photo the stack lands on when loading is done. The photo is also the first
// photo on the Home page: at the end it flies into place there.
// tilt: each card lands at a slightly different angle, like a shuffled stack.
const POSTERS = [
  { src: 'Project Banners/TRINETRA Bank Management System Poster.webp', title: 'TRINETRA', tilt: -4 },
  { src: 'Project Banners/EVOLVE Social Media Platform Poster.webp', title: 'EVOLVE', tilt: 3 },
  { src: 'Project Banners/Garam Masala Restaurant Poster.webp', title: 'Garam Masala', tilt: -2 },
  { src: 'Project Banners/FuelUpFit Fitness Application Poster.webp', title: 'FuelUpFit', tilt: 4 },
  { src: 'Project Banners/Inventory Tracking System Poster.webp', title: 'Inventory Tracker', tilt: -3 },
  { src: 'Project Banners/Piano Application Poster.webp', title: 'Piano App', tilt: 2 },
]
const PHOTO = { src: 'Profile Pictures/Profile-pic-1.webp', title: "And that's me", tilt: 0, isPhoto: true }
const FRAMES = [...POSTERS, PHOTO]
const PHOTO_INDEX = FRAMES.length - 1
const PHOTO_URL = assetUrl(PHOTO.src)

// Counter digits. Each column is a vertical strip of digits; when its digit
// changes, the strip rolls to it (a CSS transition), like an odometer.
const DIGIT_CELLS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
const HUNDREDS_CELLS = ['\u00a0', '1'] // blank until the counter reaches 100

function loadImage(url) {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = resolve
    image.onerror = resolve // a missing image must never keep the loader on screen
    image.src = url
  })
}

// Loads and decodes the stack's own <img> elements. Decoding ahead matters:
// a card hidden until its turn would otherwise show up blank for its first
// frames on screen while the browser decodes it.
function decodeCards(stackElement) {
  const cards = Array.from(stackElement.querySelectorAll('img'))
  // A broken image must never keep the loader on screen.
  return cards.map((card) => card.decode().catch(() => {}))
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Moves a digit strip so cell `cellIndex` shows. One cell is 1/cellCount of the strip.
function rollStrip(strip, cellIndex, cellCount) {
  strip.style.transform = `translateY(${(-cellIndex / cellCount) * 100}%)`
}

// Box of an element on screen, in the units the flight animation uses.
function screenBox(element) {
  const rect = element.getBoundingClientRect()
  return { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' }
}

// Exit: the photo on top of the stack flies into the Home page's photo frame
// (already in place under the loader) and reshapes into it, so the loader
// hands its photo over to the page. `flyer` is a copy of the photo that sits
// above the lifting panel. Returns false when there is nowhere to fly to.
function flyPhotoToHome(photoCard, flyer) {
  const homePhoto = document.querySelector(HOME_PHOTO_SELECTOR)
  if (!photoCard || !homePhoto) return false

  const from = screenBox(photoCard)
  const to = screenBox(homePhoto)
  const toRadius = homePhoto.getBoundingClientRect().width * HOME_PHOTO_RADIUS + 'px'

  flyer.style.display = 'block'
  photoCard.style.visibility = 'hidden' // the flyer takes its place
  flyer.animate(
    [
      // The card's shadow fades out on the way, so nothing pops when Home's own photo takes over.
      { ...from, borderRadius: '14px', boxShadow: '0 30px 60px -24px rgba(0, 0, 0, 0.65)' },
      { ...to, borderRadius: toRadius, boxShadow: '0 0 0 0 rgba(0, 0, 0, 0)' },
    ],
    { duration: FLIGHT_MS, easing: FLIGHT_EASE, fill: 'forwards' },
  )
  return true
}

function OdometerColumn({ cells, stripRef }) {
  return (
    <span className="odo-column">
      <span className="odo-strip" ref={stripRef}>
        {cells.map((cell, index) => (
          <span key={index}>{cell}</span>
        ))}
      </span>
    </span>
  )
}

// The name split into words and letters. Every letter gets its position in the
// whole name (--i), which preloader.css uses to stagger the letters one after another.
function NameLetters() {
  let letterIndex = 0
  return NAME_WORDS.map((word) => (
    <span key={word} className="loader-word">
      {Array.from(word, (letter) => {
        const index = letterIndex++
        return (
          <span key={index} className="loader-letter" style={{ '--i': index }}>
            {letter}
          </span>
        )
      })}
    </span>
  ))
}

// Class of one card in the stack: the one on top plays its landing animation,
// the one before it stays visible underneath, the rest are hidden.
function cardClassName(frame, index, current, previous) {
  const classes = ['loader-card']
  if (frame.isPhoto) classes.push('is-photo')
  if (index === current) classes.push('is-current')
  else if (index === previous) classes.push('is-previous')
  return classes.join(' ')
}

// While the loader is open, a fine pointer (mouse) tilts the poster stack in
// 3D and nudges the name the other way. Writes --px / --py (-1..1, from the
// centre of the screen) on `element` once per frame. Returns a cleanup function.
function followPointer(element) {
  let frameId = null
  let pointerX = 0
  let pointerY = 0

  function apply() {
    frameId = null
    element.style.setProperty('--px', ((pointerX / window.innerWidth) * 2 - 1).toFixed(3))
    element.style.setProperty('--py', ((pointerY / window.innerHeight) * 2 - 1).toFixed(3))
  }

  function onPointerMove(event) {
    pointerX = event.clientX
    pointerY = event.clientY
    if (frameId === null) frameId = requestAnimationFrame(apply)
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  return () => {
    window.removeEventListener('pointermove', onPointerMove)
    cancelAnimationFrame(frameId)
  }
}

// Loading screen drawn on top of the site (App.jsx decides when it is shown).
// The Home page loads underneath it while it is on screen.
// Project posters are dealt faster and faster in the centre behind the name
// (which inverts its colour where it crosses them), a rolling counter shows
// the progress, and once everything is loaded the photo of me drops onto the
// stack. The counter is tied to real work: it waits for the fonts, the images
// and the Home page's code (and for at least MIN_SHOW_MS). Then the screen
// lifts away upward while the photo flies into its place on the Home page.
// onDone: called once the exit has finished, to remove the loader.
export default function Preloader({ onDone }) {
  const [isLeaving, setIsLeaving] = useState(false)
  const [stack, setStack] = useState({ current: 0, previous: null })
  const wallSpeedRef = useRef(WALL_DRIFT)
  const preloaderRef = useRef(null)
  const stackRef = useRef(null)
  const photoCardRef = useRef(null)
  const flyerRef = useRef(null)
  const barRef = useRef(null)
  const hundredsRef = useRef(null)
  const tensRef = useRef(null)
  const unitsRef = useRef(null)

  useEffect(() => {
    document.body.style.overflow = 'hidden' // no scrolling behind the loader
    // Clicking the navbar logo fades the old page out with this class (see SiteLink.jsx).
    // The loader is drawn inside the same root, so it would stay invisible without this.
    document.body.classList.remove('is-leaving')
    // preloader.css skips painting the site underneath while the loader covers it.
    document.body.classList.add('loader-covering')
    window.scrollTo(0, 0)

    const reduceMotion = prefersReducedMotion()
    // Phones rumble the whole time the loader is up, building with the counter.
    // (Browsers only allow it after a tap: on a first visit it starts when the
    // visitor touches the screen; when the navbar logo replays the loader, at once.)
    let rumbleStrength = 0
    const stopRumble = startRumble(() => rumbleStrength)
    const stopFollowingPointer = !reduceMotion && hasFinePointer() ? followPointer(preloaderRef.current) : null
    let isReady = false
    let isPhotoSettled = false
    let shownPercent = 0
    let frameId = null
    let dealTimer = null
    let photoTimer = null
    let exitTimer = null

    // Puts frame `index` on top of the stack; the old top card stays visible under it.
    function showFrame(index) {
      setStack((current) => ({ current: index, previous: current.current }))
    }

    // Deal the posters, each one a little faster than the last, until loading is done.
    function dealNextPoster(frameMs) {
      dealTimer = setTimeout(() => {
        setStack((current) => ({ current: (current.current + 1) % POSTERS.length, previous: current.current }))
        dealNextPoster(Math.max(FASTEST_FRAME_MS, frameMs * FRAME_SPEED_UP))
      }, frameMs)
    }
    if (!reduceMotion) dealNextPoster(FIRST_FRAME_MS)

    Promise.all([
      wait(reduceMotion ? 0 : MIN_SHOW_MS),
      Promise.race([document.fonts?.ready, wait(MAX_FONT_WAIT_MS)]),
      import('./Home'), // the Home page underneath must be loaded before it is revealed
      loadImage(LOGO_URL),
      ...decodeCards(stackRef.current),
    ]).then(() => {
      isReady = true
      clearTimeout(dealTimer)
      // A short beat with the last poster on top, then the photo drops onto it.
      photoTimer = setTimeout(
        () => {
          showFrame(PHOTO_INDEX)
          photoTimer = setTimeout(() => (isPhotoSettled = true), reduceMotion ? 0 : PHOTO_DROP_MS)
        },
        reduceMotion ? 0 : PHOTO_BEAT_MS,
      )
    })

    function showPercent(value) {
      barRef.current.style.transform = `scaleX(${value / 100})`
      wallSpeedRef.current = WALL_DRIFT + (value / 100) * (WALL_FAST - WALL_DRIFT)
      rumbleStrength = value / 100
      // Whole digits only, so a strip never stops halfway between two digits.
      const whole = Math.floor(value)
      rollStrip(hundredsRef.current, Math.floor(whole / 100), HUNDREDS_CELLS.length)
      rollStrip(tensRef.current, Math.floor(whole / 10) % 10, DIGIT_CELLS.length)
      rollStrip(unitsRef.current, whole % 10, DIGIT_CELLS.length)
    }

    function startExit() {
      setIsLeaving(true)
      // The rumble stops and one firm thump sends the screen off.
      stopRumble()
      haptic('thump')
      wallSpeedRef.current = WALL_RACE
      // The site underneath is painted again; measure Home's photo frame before
      // its hero starts rising, so the photo flies to where the frame will end up.
      document.body.classList.remove('loader-covering')
      if (!reduceMotion) flyPhotoToHome(photoCardRef.current, flyerRef.current)
      document.body.classList.add('loader-revealing')
      exitTimer = setTimeout(onDone, reduceMotion ? 0 : EXIT_MS)
    }

    // Moves the shown number part of the way to its target on every frame:
    // fast at first, then slower (like a real download), and it only passes
    // WAITING_PERCENT once everything is ready. The exit waits for the photo too.
    // The step depends on the time since the last frame, not on the frame
    // count, so a slow device (fewer frames) does not make the counter crawl:
    // it closes COUNTER_CATCH_UP of the gap every 1/60 s.
    let lastTime = performance.now()
    function tick(now = performance.now()) {
      const sixtiethsElapsed = Math.min((now - lastTime) / (1000 / 60), 10)
      lastTime = now
      const target = isReady ? 100 : WAITING_PERCENT
      shownPercent += (target - shownPercent) * (1 - Math.pow(1 - COUNTER_CATCH_UP, sixtiethsElapsed))
      showPercent(shownPercent)

      if (isReady && shownPercent > 99.6 && isPhotoSettled) {
        showPercent(100)
        startExit()
        return
      }
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)

    return () => {
      stopRumble()
      stopFollowingPointer?.()
      clearTimeout(dealTimer)
      clearTimeout(photoTimer)
      cancelAnimationFrame(frameId)
      clearTimeout(exitTimer)
      document.body.style.overflow = ''
      document.body.classList.remove('loader-covering', 'loader-revealing')
    }
  }, [onDone])

  const currentFrame = FRAMES[stack.current]
  const frameNumber = String(stack.current + 1).padStart(2, '0')
  const posterCount = String(POSTERS.length).padStart(2, '0')
  const isPhotoOnTop = stack.current === PHOTO_INDEX

  return (
    <>
      <style>{preloaderCss}</style>
      <div
        ref={preloaderRef}
        className={isLeaving ? 'preloader is-leaving' : 'preloader'}
        role="status"
        aria-label="Loading"
      >
        <div className="loader-panel">
          <TypeWall speedRef={wallSpeedRef} />
          <div className="loader-glow" aria-hidden="true"></div>
          {/* Cinematic finish over the background: darker edges and film grain. */}
          <div className="loader-vignette" aria-hidden="true"></div>
          <div className="loader-grain" aria-hidden="true"></div>

          {/* The dealt stack of posters (and finally the photo).
              The inner box tilts toward the pointer. */}
          <div ref={stackRef} className={isPhotoOnTop ? 'loader-stack has-photo' : 'loader-stack'} aria-hidden="true">
            <div className="loader-stack-tilt">
              {FRAMES.map((frame, index) => (
                <img
                  key={frame.src}
                  ref={frame.isPhoto ? photoCardRef : undefined}
                  className={cardClassName(frame, index, stack.current, stack.previous)}
                  style={{ '--tilt': frame.tilt + 'deg' }}
                  src={assetUrl(frame.src)}
                  alt=""
                  decoding="async"
                />
              ))}
            </div>
          </div>

          <div className="loader-top">
            <img className="loader-logo" src={LOGO_URL} alt="" />
            <span>
              {ROLE} · © {CURRENT_YEAR}
            </span>
          </div>

          <div className="loader-center">
            {/* Screen readers get the plain name; the letter pieces are only visual. */}
            <p className="loader-name" aria-label={NAME_WORDS.join(' ')}>
              <span aria-hidden="true">
                <NameLetters />
              </span>
            </p>
          </div>

          <div className="loader-bottom">
            {/* What is on top of the stack right now. key: replays the swap animation. */}
            <span className="loader-caption" aria-hidden="true">
              <span key={stack.current} className="loader-caption-text">
                {currentFrame.isPhoto ? currentFrame.title : `${frameNumber} / ${posterCount} — ${currentFrame.title}`}
              </span>
            </span>
            <span className="loader-count" aria-hidden="true">
              <OdometerColumn cells={HUNDREDS_CELLS} stripRef={hundredsRef} />
              <OdometerColumn cells={DIGIT_CELLS} stripRef={tensRef} />
              <OdometerColumn cells={DIGIT_CELLS} stripRef={unitsRef} />
              <small>%</small>
            </span>
          </div>

          <div className="loader-line" aria-hidden="true">
            <span ref={barRef}></span>
          </div>
        </div>

        {/* Copy of the photo that flies into the Home page's photo frame on exit.
            It sits outside the panel, so it stays on screen while the panel lifts. */}
        <div className="loader-flyer" ref={flyerRef} style={{ backgroundImage: `url("${PHOTO_URL}")` }} aria-hidden="true"></div>
      </div>
    </>
  )
}
