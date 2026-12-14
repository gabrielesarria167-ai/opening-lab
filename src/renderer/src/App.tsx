import { useEffect, useState } from 'react'
import {
  Compass,
  Crown,
  Download,
  History,
  House,
  Shield,
  Swords,
  type LucideIcon
} from 'lucide-react'
import Home from './screens/Home'
import OpeningPage from './screens/OpeningPage'
import Learn from './screens/Learn'
import Drill from './screens/Drill'
import Play from './screens/Play'
import Explore from './screens/Explore'
import Games from './screens/Games'
import { loadOnStart } from './lib/myGames'
import type { Go, Route } from './lib/route'

const NAV: { label: string; icon: LucideIcon; route: Route; active: (r: Route) => boolean }[] = [
  {
    label: 'Home',
    icon: House,
    route: { name: 'home' },
    active: (r) => r.name === 'home' && !r.filter
  },
  {
    label: 'White openings',
    icon: Crown,
    route: { name: 'home', filter: 'white' },
    active: (r) => r.name === 'home' && r.filter === 'white'
  },
  {
    label: 'Black openings',
    icon: Shield,
    route: { name: 'home', filter: 'black' },
    active: (r) => r.name === 'home' && r.filter === 'black'
  },
  { label: 'Play', icon: Swords, route: { name: 'play' }, active: (r) => r.name === 'play' },
  { label: 'My games', icon: History, route: { name: 'games' }, active: (r) => r.name === 'games' },
  {
    label: 'Explore',
    icon: Compass,
    route: { name: 'explore' },
    active: (r) => r.name === 'explore'
  }
]

export default function App(): React.JSX.Element {
  const [route, setRoute] = useState<Route>({ name: 'home' })
  // Play stays mounted so a game goes on while you visit other sections. A Play route that names an
  // opening (or line, or side) starts a new game; the bare one from the nav resumes the current game.
  const [play, setPlay] = useState<{ route: Extract<Route, { name: 'play' }>; n: number }>()
  const [update, setUpdate] = useState<{ version: string; download: boolean }>()
  useEffect(() => window.updates?.onUpdate(setUpdate), [])
  useEffect(loadOnStart, []) // My games: the remembered account's games, once per start
  const go: Go = (r) => {
    if (r.name === 'play' && (r.id || r.lineId || r.side || !play))
      setPlay({ route: r, n: (play?.n ?? 0) + 1 })
    setRoute(r)
  }
  return (
    <div className="flex h-full bg-bg text-text">
      <nav className="nav-rail w-52 shrink-0 p-3 flex flex-col gap-1" aria-label="Main">
        <div className="font-display text-xl px-3 py-4">OpeningLab</div>
        {NAV.map((n) => (
          <button
            key={n.label}
            className={`nav-item text-left ${n.active(route) ? 'active' : ''}`}
            aria-current={n.active(route) ? 'page' : undefined}
            onClick={() => go(n.route)}
          >
            <n.icon size={18} aria-hidden="true" />
            {n.label}
          </button>
        ))}
        {update && (
          <div className="mt-auto space-y-3 p-1">
            <p className="text-sm text-muted">
              {update.download
                ? `Version ${update.version} is out: download it, then drag it onto Applications.`
                : `Version ${update.version} is ready. Update restarts OpeningLab.`}
            </p>
            <button className="btn btn-primary w-full" onClick={() => window.updates?.install()}>
              <Download size={18} aria-hidden="true" />
              {update.download ? 'Download' : 'Update'}
            </button>
          </div>
        )}
      </nav>
      <main className="flex-1 min-w-0 overflow-auto p-6">
        {route.name === 'home' && <Home filter={route.filter} go={go} />}
        {route.name === 'opening' && (
          <OpeningPage key={route.id} id={route.id} side={route.side} go={go} />
        )}
        {route.name === 'learn' && (
          <Learn key={`${route.id} ${route.lineId} ${route.ply}`} route={route} go={go} />
        )}
        {route.name === 'drill' && <Drill key={JSON.stringify(route)} route={route} go={go} />}
        {play && <Play key={play.n} route={play.route} go={go} active={route.name === 'play'} />}
        {route.name === 'games' && <Games go={go} />}
        {route.name === 'explore' && <Explore go={go} />}
      </main>
    </div>
  )
}
