import { type OtherWork, SEARCH_POPUP, SearchFoot, SearchShelves, type SearchView } from '@/components/site-search'
import { CATEGORIES, categoryPath } from '@/lib/categories'
import { BROWSE_PATH, MARKETPLACES_PATH, palettesPath, searchText } from '@/lib/gallery'
import { makePath } from '@/lib/names'
import { phrase, plain } from '@/lib/phrase'
import { html } from '@/lib/render'
import { marketsFor, type SearchWork, searchWorks } from '@/lib/search'
import { BUILTIN, type Theme } from '@/lib/themes'
import { byWork, tileLook, workPath, type WorkShelf } from '@/lib/works'
import { paletteNameOf, requestUrl } from '../../src/core/names.ts'
import { announce, fill, reducedMotion } from './dom'
import { composing, letter, typing } from './keys'
import { NameLookup } from './names'
import { palettes } from './palettes'
import { heldIndex, searchIndex } from './search-index'
import { stretch } from './tools'
import type { ItemHighlighted, OpenChange, ValueChange } from './ui/change'
import { hide, show } from './ui/popover'
import { choose, current, show as wearShow } from './wear'

const TRY_MS = 150

const SAY_MS = 600

const FADE_MS = 260

const LATE_MARGIN = '320px 0px'

type Loaded = { state: 'idle' | 'loading' | 'failed' } | { state: 'ready'; themes: Theme[]; shelves: WorkShelf[] }

const LISTS = [BROWSE_PATH, ...CATEGORIES.map((category) => categoryPath(category.slug)), MARKETPLACES_PATH]

function onBrowse(): boolean {
  return LISTS.includes(location.pathname)
}

function allPath(query: string): string {
  const path = onBrowse() ? location.pathname : BROWSE_PATH

  return `${path}?${new URLSearchParams({ q: query })}`
}

function marketOf(work: SearchWork): string {
  const name = work.palettes[0]?.name ?? ''

  return name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : ''
}

function reveal(image: HTMLImageElement) {
  if (!reducedMotion()) {
    image.addEventListener(
      'load',
      () => image.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease-out' }),
      { once: true },
    )
  }

  if (image.dataset.srcset) image.srcset = image.dataset.srcset

  if (image.dataset.src) image.src = image.dataset.src
}

class SiteSearch extends HTMLElement {
  #input: HTMLInputElement | null = null
  #popup: HTMLElement | null = null
  #box: HTMLElement | null = null
  #button: HTMLElement | null = null
  #loaded: Loaded = { state: 'idle' }
  #before: Theme | null = null
  #trying = 0
  #saying = 0
  #drawn = ''
  #footed = ''
  #lit: HTMLElement | null = null
  #late: IntersectionObserver | null = null
  #names = new NameLookup((asked) => {
    if (asked === this.#query()) this.#render()
  })

  #load = () => {
    const was = this.#loaded.state

    if (was === 'loading' || was === 'ready') return
    this.#loaded = { state: 'loading' }
    Promise.all([palettes(palettesPath(BUILTIN)), searchIndex().catch(() => null)]).then(
      ([themes]) => {
        this.#loaded = { state: 'ready', themes, shelves: byWork(themes) }

        if (!this.#isOpen()) return
        this.#before ??= this.#themed(current())
        this.#render()
      },
      () => {
        this.#loaded = { state: 'failed' }

        if (this.#isOpen()) this.#render()
      },
    )
  }

  #typed = () => {
    this.#names.later(this.#query())
    this.#render()
  }

  #key = (event: KeyboardEvent) => {
    if (composing(event)) return

    if (event.key === 'Escape') {
      event.preventDefault()
      this.#close(true)

      return
    }

    if (event.key !== 'Enter' || !event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return
    const lit = this.querySelector<HTMLElement>('[data-slot="combobox-item"][data-highlighted]')
    const work = lit?.closest<HTMLElement>('[data-shelf]')?.dataset.work

    if (!work) return
    event.preventDefault()
    event.stopPropagation()
    this.#close(false)
    location.assign(workPath(work))
  }

  #find = (event: KeyboardEvent) => {
    if (!letter(event, 'k') || event.metaKey === event.ctrlKey || event.altKey || event.shiftKey) return

    if (event.defaultPrevented || composing(event) || (typing(event.target) && event.target !== this.#input)) return
    event.preventDefault()
    this.#open()
  }

  #outside = (event: PointerEvent) => {
    const target = event.target as Node

    if (!this.#isOpen() || this.#box?.contains(target) || this.#popup?.contains(target)) return
    this.#close(false)
  }

  #left = (event: FocusEvent) => {
    const next = event.relatedTarget

    if (!(next instanceof Node) || this.#box?.contains(next) || this.#popup?.contains(next)) return
    this.#close(false)
  }

  #toggled = (event: CustomEvent<OpenChange>) => {
    if (event.target !== this.#popup || event.detail.open) return
    const inside = this.contains(document.activeElement)
    this.#settle()

    if (inside) this.#button?.focus({ preventScroll: true })
  }

  #press = (event: MouseEvent) => {
    const target = event.target as Element

    if (target.closest('[data-search-open]')) this.#isOpen() ? this.#close(true) : this.#open()
    else if (target.closest('[data-search-close]')) this.#close(true)
    else if (target.closest('[data-open-work]')) this.#close(false)
  }

  #keep = (event: MouseEvent) => {
    if (this.#popup?.contains(event.target as Node) && !(event.target as Element).closest('input'))
      event.preventDefault()
  }

  #lighted = (event: CustomEvent<ItemHighlighted>) => {
    const lit = this.querySelector<HTMLElement>('[data-slot="combobox-item"][data-highlighted]')
    const shelf = lit?.closest<HTMLElement>('[data-shelf]') ?? null
    const theme = this.#themed(event.detail.value)

    if (this.#lit && this.#lit !== shelf) this.#rest(this.#lit)
    this.#lit = shelf

    if (shelf && theme) shelf.querySelector('[data-slot="melt-card"]')?.setAttribute('style', tileLook(theme))
    window.clearTimeout(this.#trying)

    if (!this.#isOpen()) return

    if (!theme) {
      this.#putBack()

      return
    }

    this.#trying = window.setTimeout(() => this.#tryOn(theme, lit), TRY_MS)
  }

  #picked = (event: CustomEvent<ValueChange>) => {
    const theme = this.#themed(event.detail.value)

    if (!theme) {
      event.preventDefault()

      return
    }

    window.clearTimeout(this.#trying)
    this.#before = theme
    choose(theme)
    this.#close(true)
  }

  #back = (event: PageTransitionEvent) => {
    if (event.persisted && this.#isOpen()) this.#close(false)
  }

  connectedCallback() {
    this.#input = this.querySelector<HTMLInputElement>('[data-slot="combobox-input"]')
    this.#popup = document.getElementById(SEARCH_POPUP)
    this.#box = this.querySelector<HTMLElement>('[data-search-box]')
    this.#button = this.querySelector<HTMLElement>('[data-search-open]')
    this.#input?.addEventListener('input', this.#typed)
    this.#input?.addEventListener('keydown', this.#key)
    this.#box?.addEventListener('focusout', this.#left)
    this.#box?.addEventListener('pointerenter', this.#load)
    this.#box?.addEventListener('focusin', this.#load)
    this.#popup?.addEventListener('openchange', this.#toggled)
    this.addEventListener('click', this.#press)
    this.addEventListener('mousedown', this.#keep)
    this.addEventListener('itemhighlighted', this.#lighted)
    this.addEventListener('valuechange', this.#picked)
    window.addEventListener('keydown', this.#find)
    window.addEventListener('pageshow', this.#back)
    document.addEventListener('pointerdown', this.#outside, true)
  }

  disconnectedCallback() {
    this.#input?.removeEventListener('input', this.#typed)
    this.#input?.removeEventListener('keydown', this.#key)
    this.#box?.removeEventListener('focusout', this.#left)
    this.#box?.removeEventListener('pointerenter', this.#load)
    this.#box?.removeEventListener('focusin', this.#load)
    this.#popup?.removeEventListener('openchange', this.#toggled)
    this.removeEventListener('click', this.#press)
    this.removeEventListener('mousedown', this.#keep)
    this.removeEventListener('itemhighlighted', this.#lighted)
    this.removeEventListener('valuechange', this.#picked)
    window.removeEventListener('keydown', this.#find)
    window.removeEventListener('pageshow', this.#back)
    document.removeEventListener('pointerdown', this.#outside, true)
    window.clearTimeout(this.#trying)
    window.clearTimeout(this.#saying)
    this.#late?.disconnect()
    this.#names.stop()
  }

  #query(): string {
    return this.#input?.value.trim() ?? ''
  }

  #isOpen(): boolean {
    return this.#popup?.matches(':popover-open') ?? false
  }

  #themed(name: string | null | undefined): Theme | null {
    return this.#loaded.state === 'ready' ? (this.#loaded.themes.find((theme) => theme.name === name) ?? null) : null
  }

  #open() {
    if (this.#isOpen()) {
      this.#input?.focus({ preventScroll: true })

      return
    }

    this.#load()
    this.#names.warm()
    this.#before = this.#themed(current())
    const combo = this.querySelector<HTMLElement>('[data-slot="combobox"]')

    if (combo) combo.dataset.value = current()
    stretch()
    const tools = this.closest<HTMLElement>('[data-tools]')
    tools?.style.setProperty('--shut-width', `${tools.offsetWidth}px`)
    this.#box?.setAttribute('data-expanded', '')
    this.#button?.setAttribute('aria-expanded', 'true')
    this.#drawn = ''
    this.#render()

    if (this.#popup) show(this.#popup, 'none')
    this.#input?.focus({ preventScroll: true })
  }

  #close(refocus: boolean) {
    if (this.#isOpen() && this.#popup) hide(this.#popup, 'none')
    this.#settle()

    if (refocus) this.#button?.focus({ preventScroll: true })
  }

  #settle() {
    window.clearTimeout(this.#trying)
    this.#putBack()

    if (this.#box?.hasAttribute('data-expanded')) stretch()
    this.#box?.removeAttribute('data-expanded')
    this.#button?.setAttribute('aria-expanded', 'false')

    if (this.#input) this.#input.value = ''
    this.#input?.removeAttribute('aria-activedescendant')

    for (const item of this.querySelectorAll('[data-highlighted]')) item.removeAttribute('data-highlighted')
    this.#names.later('')
  }

  #putBack() {
    window.clearTimeout(this.#trying)
    const before = this.#before

    if (before && current() !== before.name) wearShow(before)
    this.#foot()
  }

  #tryOn(theme: Theme, lit: HTMLElement | null) {
    if (!this.#isOpen() || current() === theme.name) return
    const spot = lit?.getBoundingClientRect()

    wearShow(theme, spot ? { x: spot.left + spot.width / 2, y: spot.top + spot.height / 2 } : null)
    this.#foot()
  }

  #rest(shelf: HTMLElement) {
    const worn = this.#before?.name ?? current()

    const here = [...shelf.querySelectorAll<HTMLElement>('[data-slot="combobox-item"]')].some(
      (item) => item.dataset.value === worn,
    )

    const theme = this.#themed(here ? worn : shelf.dataset.lead)

    if (theme) shelf.querySelector('[data-slot="melt-card"]')?.setAttribute('style', tileLook(theme))
  }

  #view(): SearchView {
    const query = this.#query()
    const asked = query.toLowerCase()
    const index = heldIndex()
    const answer = this.#names.answers.get(query)
    const named = this.#names.named(query)
    const worn = this.#before?.name ?? current()

    const base = {
      query,
      worn,
      arts: new Map((index?.works ?? []).map((work) => [work.id, work])),
      label: answer?.label ?? query,
      make: makePath(answer?.name ?? paletteNameOf(query) ?? null),
      request: answer?.request ?? requestUrl(query),
    }

    const loaded = this.#loaded

    if (loaded.state !== 'ready') {
      const state = loaded.state === 'failed' ? 'unloaded' : 'loading'

      return { ...base, state, shelves: [], others: [], found: [], markets: [] }
    }

    const hits = asked && index ? searchWorks(index.works, query, named) : []
    let shelves = loaded.shelves

    if (asked) {
      const order = new Map(hits.map((hit, at) => [hit.work.id, at]))

      shelves = shelves
        .map((shelf) => {
          const called = shelf.work !== null && named.includes(shelf.work.id)

          return { ...shelf, themes: shelf.themes.filter((theme) => called || searchText(theme).includes(asked)) }
        })
        .filter((shelf) => shelf.themes.length > 0)
        .map((shelf, at) => ({ shelf, at, rank: (shelf.work && order.get(shelf.work.id)) ?? hits.length }))
        .sort((a, b) => a.rank - b.rank || a.at - b.at)
        .map(({ shelf }) => shelf)
    } else {
      const mine = shelves.findIndex((shelf) => shelf.themes.some((theme) => theme.name === worn))

      if (mine > 0) shelves = [shelves[mine] as WorkShelf, ...shelves.slice(0, mine), ...shelves.slice(mine + 1)]
    }

    const builtin = new Set(loaded.shelves.flatMap((shelf) => (shelf.work ? [shelf.work.id] : [])))

    const others: OtherWork[] = hits
      .filter((hit) => !builtin.has(hit.work.id))
      .map((hit) => ({ work: hit.work, marketplace: marketOf(hit.work) }))

    const known = new Set([...builtin, ...(index?.works ?? []).map((work) => work.id)])

    const found =
      asked && shelves.length === 0 && others.length === 0
        ? (answer?.found ?? []).filter((work) => !known.has(work.id))
        : []

    const naming = this.#names.naming === query && query !== ''

    return {
      ...base,
      state: naming && this.#names.stalled ? 'naming' : asked && this.#names.failed === query ? 'failed' : 'done',
      shelves,
      others,
      found,
      markets: index ? marketsFor(index.markets, query) : [],
    }
  }

  #render() {
    const list = this.querySelector('[data-search-list]')
    const view = this.#view()

    const drawn = JSON.stringify([
      view.state,
      view.query,
      view.worn,
      view.shelves.map((shelf) => [shelf.key, ...shelf.themes.map((theme) => theme.name)]),
      view.others.map((other) => other.work.id),
      view.found.map((work) => work.id),
      view.markets.map((market) => market.id),
    ])

    if (drawn !== this.#drawn) {
      this.#drawn = drawn
      this.#lit = null
      fill(list, html(SearchShelves({ view })))
      this.#watch(list)
    }

    this.#foot()
    this.#say(view)
  }

  #foot() {
    const foot = this.querySelector('[data-search-foot]')
    const query = this.#query()
    const shown = current()
    const trying = this.#isOpen() && this.#before && shown !== this.#before.name ? this.#themed(shown) : null
    const href = query ? allPath(query) : onBrowse() ? null : BROWSE_PATH
    const footed = JSON.stringify([href, query, trying?.name ?? ''])

    if (footed === this.#footed) return
    this.#footed = footed
    fill(foot, html(SearchFoot({ href, query, trying })))
  }

  #watch(list: Element | null) {
    this.#late?.disconnect()

    const late = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue
          late.unobserve(target)
          reveal(target as HTMLImageElement)
        }
      },
      { root: list, rootMargin: LATE_MARGIN },
    )

    for (const image of list?.querySelectorAll('img[data-src]') ?? []) late.observe(image)
    this.#late = late
  }

  #say(view: SearchView) {
    window.clearTimeout(this.#saying)

    if (view.state !== 'done' || !view.query) return
    const palettes = view.shelves.reduce((sum, shelf) => sum + shelf.themes.length, 0)
    const works = view.others.length + view.found.length

    const said =
      palettes + works === 0
        ? phrase`no work or palette matches “${view.query}”`
        : plain(
            [
              palettes ? `${palettes} ${palettes === 1 ? 'palette' : 'palettes'}` : '',
              works ? `${works} more ${works === 1 ? 'work' : 'works'}` : '',
            ]
              .filter(Boolean)
              .join(', '),
          )

    this.#saying = window.setTimeout(() => announce(said), SAY_MS)
  }
}

customElements.define('site-search', SiteSearch)
