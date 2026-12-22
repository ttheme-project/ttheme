import type { MenuFacts } from '@/lib/menu'

export interface Repo {
  stars: number
  pushedAt: string
  changed?: Record<string, string>
}

export interface Facts {
  version: string
  repo: Repo | null
  menu: MenuFacts
}
