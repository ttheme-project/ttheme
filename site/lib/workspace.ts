import { MARKETPLACES_PATH } from '@/lib/gallery'
import type { GateRule, Marketplace, Theme } from '@/lib/themes'

export type Where = Pick<Marketplace, 'id' | 'repo' | 'add'> | null

export interface WorkspaceData {
  where: Where
  gate: GateRule[]
  start: string
  current: string
}

interface Neighbors {
  prev: Theme
  next: Theme
}

export function neighbors(theme: Theme, palettes: Theme[]): Neighbors {
  const home = theme.work?.id ?? null
  const shelf = palettes.filter((other) => (other.work?.id ?? null) === home)
  const at = shelf.indexOf(theme)

  return {
    prev: shelf[(at - 1 + shelf.length) % shelf.length] as Theme,
    next: shelf[(at + 1) % shelf.length] as Theme,
  }
}

export function nameAt(path: string): string | null {
  if (!path.startsWith(`${MARKETPLACES_PATH}/`)) return null

  const parts = path
    .slice(MARKETPLACES_PATH.length + 1)
    .split('/')
    .filter(Boolean)

  if (parts.length !== 2) return null

  try {
    return decodeURIComponent(parts[1] as string)
  } catch {
    return null
  }
}
