import { describe, expect, it } from 'vitest'
import { tokenize } from './tokenize'

const kinds = (s: string): string[] => tokenize(s).map((t) => `${t.type}:${t.text}`)

describe('tokenize', () => {
  it('chips moves, bolds bare squares', () => {
    expect(kinds('Play Nf6 and Bxf3, then O-O.')).toEqual([
      'text:Play ',
      'san:Nf6',
      'text: and ',
      'san:Bxf3',
      'text:, then ',
      'san:O-O',
      'text:.'
    ])
    expect(kinds('Pressure e5 and exd5 Qb6+')).toEqual([
      'text:Pressure ',
      'sq:e5',
      'text: and ',
      'san:exd5',
      'text: ',
      'san:Qb6+'
    ])
  })
  it('numbered pawn moves are chips', () => {
    expect(kinds('1.e4 ...d5')).toEqual(['san:1.e4', 'text: ', 'san:...d5'])
  })
  it('markup is not double-wrapped', () => {
    expect(kinds('**the Nf6 idea** and __d4__')).toEqual([
      'bold:the Nf6 idea',
      'text: and ',
      'under:d4'
    ])
  })
  it('ignores words', () => {
    expect(kinds('Bad idea; the bishop')).toEqual(['text:Bad idea; the bishop'])
  })
})
