import { useState } from 'react'
import { Crown, House, Shield, Swords, type LucideIcon } from 'lucide-react'
import Home from './screens/Home'
import OpeningPage from './screens/OpeningPage'
import Learn from './screens/Learn'
import Drill from './screens/Drill'
import Play from './screens/Play'
import type { Route } from './lib/route'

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
  { label: 'Play', icon: Swords, route: { name: 'play' }, active: (r) => r.name === 'play' }
]

export default function App(): React.JSX.Element {
  const [route, go] = useState<Route>({ name: 'home' })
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
      </nav>
      <main className="flex-1 min-w-0 overflow-auto p-6">
        {route.name === 'home' && <Home filter={route.filter} go={go} />}
        {route.name === 'opening' && (
          <OpeningPage key={route.id} id={route.id} side={route.side} go={go} />
        )}
        {route.name === 'learn' && <Learn key={route.id + route.lineId} route={route} go={go} />}
        {route.name === 'drill' && <Drill key={JSON.stringify(route)} route={route} go={go} />}
        {route.name === 'play' && <Play key={JSON.stringify(route)} route={route} go={go} />}
      </main>
    </div>
  )
}
