import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import BottomNav from './BottomNav'
import CreativeLayer from './CreativeLayer'
import PageTransition from './PageTransition'

// The parts of the site that stay on screen while moving between pages:
// the header, the bottom navigation bar (phones) and the decorative background layers.
// Only the page inside <Outlet /> is swapped, so the navbar never
// disappears or flickers during navigation.
export default function SiteLayout() {
  return (
    <>
      <Header />
      {/* Blank while a page's code downloads; the header stays visible. */}
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
      <BottomNav />
      <CreativeLayer />
      {/* The glitch transition that plays when moving between pages. */}
      <PageTransition />
    </>
  )
}
