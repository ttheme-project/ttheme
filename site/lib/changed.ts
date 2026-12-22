import { DOC_PAGES, DOCS_HOME } from '@/lib/docs'
import type { Repo } from '@/lib/facts'
import repo from '@/repo.json' with { type: 'json' }

const TIMES = (repo as Repo | null)?.changed ?? {}

const WRITTEN = new Map(
  [DOCS_HOME, ...DOC_PAGES.filter((page) => !page.made)].map((page) => [page.path, page.file] as const),
)

export function changedAt(path: string): string | null {
  const file = WRITTEN.get(path)

  return (file && TIMES[file]) ?? null
}
