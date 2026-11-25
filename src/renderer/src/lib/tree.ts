import type { Line } from '../data/types'
import { lineMoves } from '../drill/drill'

export type TreeNode = { san: string; ply: number; children: TreeNode[]; ends: Line[] }

/** Merge lines into a prefix tree (root has san ''). */
export function buildTree(lines: Line[]): TreeNode {
  const root: TreeNode = { san: '', ply: 0, children: [], ends: [] }
  for (const l of lines) {
    let n = root
    for (const [i, san] of lineMoves(l).entries()) {
      let c = n.children.find((x) => x.san === san)
      if (!c) n.children.push((c = { san, ply: i + 1, children: [], ends: [] }))
      n = c
    }
    n.ends.push(l)
  }
  return root
}

export const groupLines = (lines: Line[]): [string, Line[]][] => {
  const m = new Map<string, Line[]>()
  for (const l of lines) m.set(l.group, [...(m.get(l.group) ?? []), l])
  return [...m]
}

export const moveLabel = (ply: number, san: string): string =>
  ply % 2 === 1 ? `${(ply + 1) / 2}. ${san}` : san

export const parseArrows = (a?: string[]): { from: string; to: string }[] =>
  (a ?? []).flatMap((s) => {
    const m = /([a-h][1-8])\W*([a-h][1-8])/.exec(s)
    return m ? [{ from: m[1], to: m[2] }] : []
  })
