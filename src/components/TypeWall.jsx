import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../utils/mediaQueries'
import '../styles/typewall.css'

// Background of the loading screen: a tilted wall of huge outlined words
// (my tech stack) in rows that slide in opposite directions.
// The caller controls the speed through `speedRef.current` (a plain number,
// read on every frame, so changing it never re-renders anything):
//   about 0.3 = drifting, about 1.5 = fast, 7+ = racing (exit).

// From the skills on the About page. Featured ones get the accent colour.
const WORDS = ['React', 'Node.js', 'Java', 'TypeScript', 'PostgreSQL', 'Express', 'MySQL', 'Android', 'JavaScript', 'Firebase', 'Python']
const FEATURED = new Set(['React', 'Node.js', 'Java', 'TypeScript', 'PostgreSQL'])

// Each row starts the word list at a different word, so the rows do not line up.
// direction: 1 = slides right, -1 = slides left. speed: relative to the other rows.
const ROWS = [
  { firstWord: 0, direction: 1, speed: 1 },
  { firstWord: 4, direction: -1, speed: 1.25 },
  { firstWord: 8, direction: 1, speed: 0.85 },
  { firstWord: 2, direction: -1, speed: 1.1 },
  { firstWord: 6, direction: 1, speed: 0.95 },
]

const PIXELS_PER_FRAME = 1.2 // at speed 1, at 60 frames per second
const SPEED_EASE = 0.06 // how quickly the shown speed follows speedRef (per frame)

// The word list for one row, starting at a given word.
function rowWords(firstWord) {
  return [...WORDS.slice(firstWord), ...WORDS.slice(0, firstWord)]
}

function WordRun({ words }) {
  return words.map((word) => (
    <span key={word} className={FEATURED.has(word) ? 'typewall-word is-featured' : 'typewall-word'}>
      {word}
    </span>
  ))
}

export default function TypeWall({ speedRef }) {
  const rowRefs = useRef([])

  useEffect(() => {
    if (prefersReducedMotion()) return // the wall stays still

    const rows = rowRefs.current
    // Each row holds its words twice; sliding by one copy's width and jumping
    // back looks like an endless loop. Widths change when the web font loads,
    // so they are measured again whenever a row's size changes.
    // Rows can be null for a moment while the wall is being removed (React
    // clears the refs just before this effect's cleanup stops the loop), so
    // every use below skips missing rows.
    const loopWidths = rows.map((row) => (row ? row.scrollWidth / 2 : 0))
    const offsets = rows.map(() => 0)
    const resizeObserver = new ResizeObserver(() => {
      rows.forEach((row, index) => {
        if (row) loopWidths[index] = row.scrollWidth / 2
      })
    })
    rows.forEach((row) => resizeObserver.observe(row))

    let shownSpeed = speedRef.current
    let lastTime = performance.now()
    let frameId = null

    function slide(now) {
      // Frame time in "60 fps frames", so the speed is the same on any screen refresh rate.
      const frames = Math.min((now - lastTime) / (1000 / 60), 3)
      lastTime = now
      shownSpeed += (speedRef.current - shownSpeed) * SPEED_EASE * frames

      rows.forEach((row, index) => {
        const loopWidth = loopWidths[index]
        if (!row || !loopWidth) return
        const { direction, speed } = ROWS[index]
        offsets[index] = (offsets[index] + PIXELS_PER_FRAME * shownSpeed * speed * frames) % loopWidth
        // Rows sliding right start one copy to the left, so there is never a gap.
        const x = direction > 0 ? offsets[index] - loopWidth : -offsets[index]
        row.style.transform = `translate3d(${x}px, 0, 0)`
      })
      frameId = requestAnimationFrame(slide)
    }

    frameId = requestAnimationFrame(slide)
    return () => {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
    }
  }, [speedRef])

  return (
    <div className="typewall" aria-hidden="true">
      <div className="typewall-tilt">
        {ROWS.map((row, index) => (
          <div
            key={index}
            className="typewall-row"
            ref={(element) => {
              rowRefs.current[index] = element
            }}
            style={{ '--row': index }}
          >
            {/* The same words twice, for the endless loop. */}
            <WordRun words={rowWords(row.firstWord)} />
            <WordRun words={rowWords(row.firstWord)} />
          </div>
        ))}
      </div>
    </div>
  )
}
