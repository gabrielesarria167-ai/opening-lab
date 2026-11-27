import { describe, expect, it } from 'vitest'
import type { Opening } from '../data/types'
import {
  classify,
  engineVerdict,
  fenAfter,
  isMastered,
  lineMoves,
  nextHint,
  pawnsLost,
  pickLine,
  progressKey,
  squaresOf,
  updateProgress
} from './drill'

const o: Opening = {
  id: 't',
  name: 'T',
  eco: 'B10',
  side: 'black',
  summary: '',
  ideas: [],
  example: { fen: '', caption: '' },
  refs: [],
  lines: [
    { id: 'a', name: 'A', group: 'g', kind: 'main', eco: 'B10', moves: 'e4 c6 d4 d5', refs: [] },
    {
      id: 'b',
      name: 'B',
      group: 'g',
      kind: 'sideline',
      eco: 'B10',
      moves: 'e4 c6 Nc3 d5',
      refs: []
    },
    { id: 'c', name: 'C', group: 'h', kind: 'trap', eco: 'B10', moves: 'e4 e5 Nf3', refs: [] }
  ],
  notes: {
    'e4 c6': { why: 'x', hint: 'idea', alts: [{ san: 'e6', verdict: 'good', why: 'French' }] },
    'e4 c6 d4 d5': { why: 'y' }
  }
}
const [a, b] = o.lines

describe('drill', () => {
  it('classifies', () => {
    expect(classify(o, a, 1, 'c6').kind).toBe('book')
    expect(classify(o, a, 1, 'e6')).toMatchObject({ kind: 'alt' })
    expect(classify(o, a, 1, 'e5', o.lines).kind).toBe('other-line')
    expect(classify(o, a, 1, 'e5').kind).toBe('unknown')
    expect(classify(o, a, 2, 'Nc3', o.lines)).toMatchObject({ kind: 'other-line', line: b })
    expect(classify(o, a, 2, 'Nc3').kind).toBe('unknown')
    expect(classify(o, a, 3, 'Nf6').kind).toBe('unknown')
  })
  it('hints escalate and skip missing idea', () => {
    expect(nextHint(0, o.notes['e4 c6'])).toBe(1)
    expect(nextHint(0, o.notes['e4 c6 d4 d5'])).toBe(2)
    expect(nextHint(2)).toBe(3)
    expect(nextHint(3)).toBe(3)
  })
  it('positions', () => {
    expect(fenAfter(lineMoves(a), 0)).toContain('rnbqkbnr/pppppppp')
    expect(squaresOf(lineMoves(a), 2, 'd4')).toEqual({ from: 'd2', to: 'd4' })
  })
  it('picks weighted with injected rng', () => {
    const p = { [progressKey('t', 'a')]: { clean: 3, runs: 3 } }
    // a mastered (w1), b (w6), c (w6): rng 0 -> a, rng 0.2 -> b, rng .99 -> c
    expect(pickLine(o, o.lines, p, () => 0).id).toBe('a')
    expect(pickLine(o, o.lines, p, () => 0.2).id).toBe('b')
    expect(pickLine(o, o.lines, p, () => 0.99).id).toBe('c')
    expect(pickLine(o, o.lines, p, () => 0, 'a').id).toBe('b')
  })
  it('updates progress; mastered after 3 clean runs', () => {
    let p = {}
    const k = progressKey('t', 'a')
    p = updateProgress(p, k, true)
    p = updateProgress(p, k, false)
    p = updateProgress(p, k, true)
    expect(isMastered(p, k)).toBe(false)
    p = updateProgress(p, k, true)
    expect(isMastered(p, k)).toBe(true)
  })
  it('computes pawns lost from learner POV', () => {
    expect(pawnsLost(50, -50, 'white')).toBe(1)
    expect(pawnsLost(-50, 50, 'black')).toBe(1)
  })
  it('names mates instead of absurd pawn counts', () => {
    expect(engineVerdict(99995, 30, 'white')).toMatch(/misses a forced mate/)
    expect(engineVerdict(20, -99996, 'white')).toMatch(/allows a forced mate/)
    expect(engineVerdict(-99995, -99993, 'black')).toBeNull() // both mate, slower is fine
    expect(engineVerdict(40, -80, 'white')).toMatch(/1\.2 pawns/)
    expect(engineVerdict(40, 20, 'white')).toBeNull()
  })
})
