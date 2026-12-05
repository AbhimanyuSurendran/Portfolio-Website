import { useEffect, useState } from 'react'
import PageLayout from '../components/PageLayout'
import SocialDock from '../components/SocialDock'
import ScriptName from '../components/ScriptName'
import { useTypewriter } from '../hooks/useTypewriter'
import homeCss from '../styles/home.css?inline'

const ROLES = ['Software Developer', 'Full-Stack Developer', 'Web Developer', 'React Developer', 'Android Developer']

const CONTACT_LINKS = [
  { name: 'LinkedIn', url: 'https://www.linkedin.com/in/abhimanyu-surendran-53b9b3234/', logo: 'home_elements/linkedin-logo.png' },
  { name: 'GitHub', url: 'https://github.com/AbhimanyuSurendran', logo: 'home_elements/github-logo.png' },
  { name: 'Facebook', url: 'https://www.facebook.com/abhi.surendran.169/', logo: 'home_elements/facebook-logo.png' },
  { name: 'Instagram', url: 'https://www.instagram.com/abhimanyusurendran01/', logo: 'home_elements/instagram-logo.png' },
]

// The photos themselves are CSS backgrounds (li:nth-child rules in home.css).
const SLIDE_COUNT = 6
const SLIDE_INTERVAL_MS = 6500 // also drives the fill of the pager bar (--slide-ms in home.css)
// The edge each photo scans in from, in turn (home.css reads data-from).
const SLIDE_DIRECTIONS = ['top', 'right', 'bottom', 'left']

// Chat widget (Botpress). The second script holds the bot's configuration and
// needs the first one to be loaded already, so they are added one after the other.
const CHATBOT_SCRIPTS = [
  'https://cdn.botpress.cloud/webchat/v2.2/inject.js',
  'https://files.bpcontent.cloud/2025/04/01/10/20250401103738-L5WYZ13S.js',
]

function loadScriptsInOrder(urls) {
  const [nextUrl, ...remainingUrls] = urls
  if (!nextUrl) return
  // Visiting Home twice must not add the widget twice.
  if (document.querySelector(`script[src="${nextUrl}"]`)) {
    loadScriptsInOrder(remainingUrls)
    return
  }
  const script = document.createElement('script')
  script.src = nextUrl
  script.onload = () => loadScriptsInOrder(remainingUrls)
  document.body.appendChild(script)
}

// Index of the photo to show: starts at the first one, then moves on every few seconds.
// showSlide(index) jumps to a photo; because the timer restarts after every change,
// a photo the visitor picked is shown for the full time too.
function useSlideshow(slideCount) {
  const [activeSlide, setActiveSlide] = useState(0)

  useEffect(() => {
    const timerId = setTimeout(() => {
      setActiveSlide((current) => (current + 1) % slideCount)
    }, SLIDE_INTERVAL_MS)
    return () => clearTimeout(timerId)
  }, [activeSlide, slideCount])

  return [activeSlide, setActiveSlide]
}

export default function Home() {
  const { text: typedRole, isTyping } = useTypewriter(ROLES)
  const [activeSlide, showSlide] = useSlideshow(SLIDE_COUNT)

  // The chat widget is not needed to read the page, so it loads once the
  // browser is idle (or after 4s at most) instead of competing with the first paint.
  useEffect(() => {
    const startLoading = () => loadScriptsInOrder(CHATBOT_SCRIPTS)
    if (!('requestIdleCallback' in window)) {
      const timerId = setTimeout(startLoading, 2000)
      return () => clearTimeout(timerId)
    }
    const idleId = requestIdleCallback(startLoading, { timeout: 4000 })
    return () => cancelIdleCallback(idleId)
  }, [])

  return (
    <PageLayout title="Home" description="Abhimanyu Surendran is a full-stack software developer building web and Android applications with React, Node.js, TypeScript, Java and PostgreSQL." pageCss={homeCss}>
      {/* Hero: two-column glass layout (text left, photo slider right) */}
      <main className="hero">
        <div className="profile-title">
          <h1 className="name">Abhimanyu Surendran</h1>
          <h2>
            I am a <span className="typed-text">{typedRole}</span>
            <span className={isTyping ? 'cursor typing' : 'cursor'}>&nbsp;</span>
          </h2>
          <h3>
            I'm a developer focused on creating smooth, responsive web and Android experiences. I turn ideas into
            functional, user-friendly digital solutions.
          </h3>
          <h4 style={{ textAlign: 'center' }}>Contact Me</h4>
          <SocialDock links={CONTACT_LINKS} />
        </div>

        <div className="profile-image">
          <div className="profile-container">
            <div className="row full-height justify-content-center">
              <div className="col-lg-10 col-xl-8 align-self-center padding-tb">
                <div className="section mx-auto text-center slider-height-padding">
                  {/* data-tilt: the photo leans toward the pointer inside its frame (usePointerEffects.js). */}
                  <div className="photo-stage" data-tilt>
                    <ul>
                      {Array.from({ length: SLIDE_COUNT }, (_, index) => (
                        <li
                          key={index}
                          className={index === activeSlide ? 'slide active' : 'slide'}
                          data-from={SLIDE_DIRECTIONS[index % SLIDE_DIRECTIONS.length]}
                        ></li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* One bar per photo: the current one fills up over the time the photo is shown. */}
            <div className="slide-pager" style={{ '--slide-ms': SLIDE_INTERVAL_MS + 'ms' }}>
              {Array.from({ length: SLIDE_COUNT }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={index === activeSlide ? 'pager-dot is-active' : 'pager-dot'}
                  aria-label={'Show photo ' + (index + 1)}
                  aria-current={index === activeSlide ? 'true' : undefined}
                  onClick={() => showSlide(index)}
                >
                  <i></i>
                </button>
              ))}
            </div>
          </div>
          <ScriptName text="Abhimanyu Surendran" />
        </div>
      </main>
    </PageLayout>
  )
}
