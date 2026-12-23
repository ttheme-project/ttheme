import { lookOf, SEARCH_PATH, type SearchIndex, type SearchWork } from '@/lib/search'
import type { Theme } from '@/lib/themes'
import { byWork, facetStyle, leadOf, workPath, type WorkShelf } from '@/lib/works'

type Loaded =
  | { state: 'idle' | 'failed' }
  | { state: 'loading'; load: Promise<SearchIndex> }
  | { state: 'held'; load: Promise<SearchIndex>; index: SearchIndex }

let loaded: Loaded = { state: 'idle' }

export function searchIndex(): Promise<SearchIndex> {
  if (loaded.state === 'loading' || loaded.state === 'held') return loaded.load

  const load = fetch(SEARCH_PATH, { priority: 'low' }).then((response) => {
    if (!response.ok) throw new Error(String(response.status))

    return response.json() as Promise<SearchIndex>
  })

  loaded = { state: 'loading', load }
  load.then(
    (index) => {
      loaded = { state: 'held', load, index }
    },
    () => {
      loaded = { state: 'failed' }
    },
  )

  return load
}

export function heldIndex(): SearchIndex | null {
  return loaded.state === 'held' ? loaded.index : null
}

export function indexFailed(): boolean {
  return loaded.state === 'failed'
}

function plainWork(shelf: WorkShelf): SearchWork[] {
  if (!shelf.work) return []
  const { id, name, native, lang } = shelf.work

  const palettes = shelf.themes.map((theme) => ({
    name: theme.id,
    slug: theme.name,
    native: theme.character?.native ?? [],
    face: null,
    look: lookOf(theme),
  }))

  return [
    {
      id,
      name,
      native,
      lang,
      path: workPath(id),
      art: null,
      frame: null,
      facets: facetStyle(leadOf(shelf)),
      search: [id, name, native ?? ''].join('\n').toLowerCase(),
      palettes,
    },
  ]
}

export function plainIndex(themes: readonly Theme[]): SearchIndex {
  return { works: byWork(themes).flatMap(plainWork), markets: [] }
}
