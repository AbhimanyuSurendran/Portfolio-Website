import { lazy, useCallback, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Preloader from './pages/Preloader'
import SiteLayout from './components/SiteLayout'
import { useDisableRightClick } from './hooks/useDisableRightClick'
import { useImageFallbacks } from './hooks/useImageFallbacks'
import { usePointerEffects } from './hooks/usePointerEffects'

// Each page is its own chunk, so a visitor only downloads the pages they open.
const Home = lazy(() => import('./pages/Home'))
const Projects = lazy(() => import('./pages/Projects'))
const Skills = lazy(() => import('./pages/Skills'))
const Certificates = lazy(() => import('./pages/Certificates'))
const Publications = lazy(() => import('./pages/Publications'))
const About = lazy(() => import('./pages/About'))

// The loading screen is shown whenever "/" is opened: when the site is opened
// at its main address, and when the navbar logo (which links to "/") is clicked.
// It is drawn ON TOP of the site rather than as its own page, so the Home page
// loads underneath it and the loader's exit reveals the real page.
function useLoaderVisibility() {
  const { pathname } = useLocation()
  const [isLoaderOpen, setIsLoaderOpen] = useState(pathname === '/')
  const [previousPath, setPreviousPath] = useState(pathname)

  // Opening "/" again (logo click) shows the loader again. Updating state while
  // rendering is React's recommended way to react to a changed value without an extra paint.
  if (pathname !== previousPath) {
    setPreviousPath(pathname)
    if (pathname === '/') setIsLoaderOpen(true)
  }

  // Stable function, so the Preloader's effect does not restart on every render.
  const closeLoader = useCallback(() => setIsLoaderOpen(false), [])
  return { isLoaderOpen, closeLoader }
}

export default function App() {
  // Behaviours that apply to the whole site, whichever page is open.
  useDisableRightClick()
  useImageFallbacks()
  usePointerEffects()
  const { isLoaderOpen, closeLoader } = useLoaderVisibility()

  return (
    <>
      <Routes>
        {/* "/" only shows the loader (above) and moves on to Home underneath it. */}
        <Route path="/" element={<Navigate to="/home" replace />} />
        {/* SiteLayout (header + background layers) stays mounted while these pages change. */}
        <Route element={<SiteLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/skills" element={<Skills />} />
          <Route path="/certificates" element={<Certificates />} />
          <Route path="/publications" element={<Publications />} />
          <Route path="/about" element={<About />} />
        </Route>
        {/* Unknown address: go to the Home page. */}
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      {isLoaderOpen && <Preloader onDone={closeLoader} />}
    </>
  )
}
