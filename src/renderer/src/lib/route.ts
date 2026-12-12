import type { Side } from '../data/types'

export type Scope =
  { kind: 'line'; lineId: string } | { kind: 'group'; group: string } | { kind: 'opening' }
export type Route =
  | { name: 'home'; filter?: Side }
  | { name: 'opening'; id: string; side?: Side }
  | { name: 'learn'; id: string; lineId: string; side: Side; ply?: number }
  | { name: 'drill'; id: string; scope: Scope; side: Side }
  | { name: 'play'; id?: string; lineId?: string; side?: Side }
  | { name: 'games' }
  | { name: 'explore' }
export type Go = (r: Route) => void
