import {
  type Columns,
  SEARCH_POPUP,
  SearchBare,
  SearchCast,
  SearchEmpty,
  SearchFoot,
  SearchGhost,
  SearchLabel,
  SearchLost,
  SearchName,
  type SearchRow,
  type SearchView,
  SearchWorkRow,
} from '@/components/site-search'
import { CATEGORIES, categoryPath } from '@/lib/categories'
import type { FoundWork } from '@/lib/found'
import { BROWSE_PATH, marketplacePath, MARKETPLACES_PATH, palettesPath } from '@/lib/gallery'
import { makePath, NAME_PAUSE } from '@/lib/names'
import { type Phrase, phrase, plain } from '@/lib/phrase'
import { html } from '@/lib/render'
import {
  marketsFor,
  type SearchIndex,
  type SearchMarket,
  type SearchPalette,
  type SearchWork,
  searchWorks,
} from '@/lib/search'
import { BUILTIN, type Theme } from '@/lib/themes'
import { plural } from '@/lib/utils'
import { workPath, WORN_FACETS } from '@/lib/works'
import { paletteNameOf, requestUrl } from '../../src/core/names.ts'
import { publisherOf } from '../../src/core/theme.ts'
import { announce, arrange, fill, parsed, plainClick, reducedMotion, whenIdle } from './dom'
import { composing, letter, typing } from './keys'
import { NameLookup } from './names'
import { palettes } from './palettes'
import { plainIndex, searchIndex } from './search-index'
import { stretch } from './tools'
import type { ItemHighlighted, OpenChange, ValueChange } from './ui/change'
import { begin, light } from './ui/combobox'
import { hide, show } from './ui/popover'
import { choose, chosen, current, show as wearShow } from './wear'

const TRY_MS = 150

const SAY_MS = 600

const FADE_MS = 260

const IDLE_MS = 500

const LATE_MARGIN = '240px 0px'

const FIRST_WORKS = 6

const SLIDE: KeyframeAnimationOptions = { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }

const LEAVE: KeyframeAnimationOptions = { duration: 180, easing: 'ease-out', fill: 'forwards' }

const TURN: KeyframeAnimationOptions = { duration: 180, easing: 'ease-out' }

const SHELF_ROWS = 4

const HIT_ROWS = 2

const BRINK = 28

const AT_ONCE = 6

const DOUBLE_MS = 500

const NEAR = 8

const WORK = 'work:'

const ALL = 'more:'

const SLIM = matchMedia('(width < 440px)')

type Loaded = { state: 'idle' | 'loading' | 'failed' } | { state: 'ready'; themes: Theme[]; index: SearchIndex }

interface Block {
  node: HTMLElement
  cell: HTMLElement
  link: Element
  name: string
  cast: string
}

const LISTS = [BROWSE_PATH, ...CATEGORIES.map((category) => categoryPath(category.slug)), MARKETPLACES_PATH]

function onBrowse(): boolean {
  return LISTS.includes(location.pathname)
}

function allPath(query: string): string {
  const path = onBrowse() ? location.pathname : BROWSE_PATH

  return `${path}?${new URLSearchParams({ q: query })}`
}

function builtin(palette: SearchPalette): boolean {
  return publisherOf(palette.name) === BUILTIN
}

function held(work: SearchWork): boolean {
  return work.palettes.some(builtin)
}

function wholeOf(work: SearchWork): SearchRow {
  return { work, palettes: work.palettes, market: null }
}

function foundRow({ id, name, native, lang, art }: FoundWork): SearchRow {
  return wholeOf({
    id,
    name,
    native,
    lang,
    art,
    frame: null,
    path: workPath(id),
    facets: WORN_FACETS,
    search: '',
    palettes: [],
  })
}

function marketRow(market: SearchMarket, works: readonly SearchWork[]): SearchRow {
  const { id } = market
  const lead = works.find((work) => work.art && work.palettes.some((palette) => publisherOf(palette.name) === id))

  const work: SearchWork = {
    id: `market:${id}`,
    name: id,
    native: null,
    lang: null,
    path: marketplacePath(id),
    art: lead?.art ?? null,
    frame: lead?.frame ?? null,
    facets: lead?.facets ?? WORN_FACETS,
    search: '',
    palettes: [],
  }

  return { work, palettes: [], market }
}

function reveal(image: HTMLImageElement) {
  const { src, srcset } = image.dataset

  if (!src) return
  delete image.dataset.src
  delete image.dataset.srcset
  image.loading = 'eager'

  if (srcset) image.srcset = srcset
  image.src = src

  if (image.complete || reducedMotion()) return
  image.style.opacity = '0'
  image.addEventListener(
    'load',
    () => {
      image.style.opacity = ''
      image.animate({ opacity: [0, 1] }, { duration: FADE_MS, easing: 'ease-out' })
    },
    { once: true },
  )
}

function write(element: Element, name: string, value: string | null) {
  if (value === null) element.removeAttribute(name)
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value)
}

function columns(): Columns {
  return SLIM.matches ? 2 : 3
}

class SiteSearch extends HTMLElement {
  #input: HTMLInputElement | null = null
  #popup: HTMLElement | null = null
  #box: HTMLElement | null = null
  #button: HTMLElement | null = null
  #loaded: Loaded = { state: 'idle' }
  #before: Theme | null = null
  #kept: SearchView | null = null
  #blocks = new Map<string, Block>()
  #lines = new Map<string, HTMLElement>()
  #opened = ''
  #lead = { query: '', id: '' }
  #whole = new Set<string>()
  #moved = false
  #keyed = false
  #filling = 0
  #slides: Animation[] = []
  #slid = Number.NEGATIVE_INFINITY
  #spot = [0, 0]
  #footed = ''
  #trying = 0
  #saying = 0
  #pausing = 0
  #seen = new Set<string>()
  #late: IntersectionObserver | null = null
  #names = new NameLookup((asked) => {
    if (asked === this.#query()) this.#render()
  })

  #load = () => {
    const was = this.#loaded.state

    if (was === 'loading' || was === 'ready') return
    this.#loaded = { state: 'loading' }
    Promise.all([palettes(palettesPath(BUILTIN)), searchIndex().catch(() => null)]).then(
      ([themes, index]) => {
        this.#loaded = { state: 'ready', themes, index: index ?? plainIndex(themes) }

        if (this.#isOpen()) {
          this.#before ??= this.#wearing()
          this.#name()
          this.#reset()
          this.#render()

          return
        }

        whenIdle(() => {
          if (this.#isOpen()) return
          this.#reset()
          this.#render()

          for (const work of [...this.querySelectorAll('[data-search-work]')].slice(0, FIRST_WORKS))
            for (const image of work.querySelectorAll<HTMLImageElement>('img[data-src]')) this.#reveal(image)
        }, IDLE_MS)
      },
      () => {
        this.#loaded = { state: 'failed' }

        if (this.#isOpen()) this.#render()
      },
    )
  }

  #typed = () => {
    this.#stop()
    this.#pausing = window.setTimeout(this.#paused, NAME_PAUSE)
    this.#reset()
    this.#names.later(this.#query())
    this.#render()
  }

  #paused = () => {
    this.#pausing = 0

    if (this.#waits) this.#render()
    this.#tryOn(this.#themed(this.#lit()?.dataset.value))
  }

  #key = (event: KeyboardEvent) => {
    if (composing(event)) return

    if (event.key === 'Escape') {
      event.preventDefault()
      this.#close(true)

      return
    }

    if (event.metaKey || event.ctrlKey || event.altKey) return

    if (event.key === 'Enter') this.#enter(event)
    else if (!event.shiftKey) this.#arrow(event)
  }

  #enter(event: KeyboardEvent) {
    const lit = this.#lit()

    if (lit && !event.shiftKey) return
    const path = lit ? this.#rowOf(lit)?.work.path : undefined

    this.#consume(event)

    if (!path) return
    this.#close(false)
    location.assign(path)
  }

  #arrow(event: KeyboardEvent) {
    const { key } = event
    const lit = this.#lit()

    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'PageDown' || key === 'PageUp') this.#keyed = lit !== null

    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return
    const on = key === 'ArrowRight'

    if (!lit || !(this.#keyed || (on ? this.#atEnd() : !this.#query()))) {
      event.stopPropagation()

      return
    }

    this.#keyed = true
    const open = lit.getAttribute('aria-expanded')

    if (open === null || (on && open === 'true')) return
    this.#consume(event)

    if (on || open === 'true') this.#fold(this.#rowOf(lit)?.work.id ?? '')
  }

  #find = (event: KeyboardEvent) => {
    if (event.key === 'Meta' || event.key === 'Control') this.#load()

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
    if (this.#doubled(event)) {
      event.preventDefault()
      event.stopPropagation()

      return
    }

    const target = event.target as Element

    if (target.closest('[data-search-open]')) this.#isOpen() ? this.#close(true) : this.#open()
    else if (target.closest('[data-search-close]')) this.#close(true)
    else if (target.closest('[data-search-again]')) this.#again()
    else if (target.closest('[data-search-link][href], [data-open-work]') && plainClick(event)) this.#close(false)
  }

  #doubled({ detail, timeStamp, screenX, screenY }: MouseEvent): boolean {
    const [x = 0, y = 0] = this.#spot
    const near = Math.abs(screenX - x) < NEAR && Math.abs(screenY - y) < NEAR

    this.#spot = [screenX, screenY]

    return detail > 0 && near && timeStamp - this.#slid < DOUBLE_MS
  }

  #keep = (event: MouseEvent) => {
    if (this.#popup?.contains(event.target as Node) && !(event.target as Element).closest('input'))
      event.preventDefault()
  }

  #hold = () => {
    this.#moved = true
  }

  #lighted = (event: CustomEvent<ItemHighlighted>) => {
    const { value, reason } = event.detail

    if (reason !== 'none') this.#moved = true

    if (reason === 'pointer') this.#keyed = false

    if (this.#pausing === 0) this.#tryLater(this.#themed(value))
  }

  #picked = (event: CustomEvent<ValueChange>) => {
    const { value } = event.detail
    const theme = this.#themed(value)

    if (!theme) {
      event.preventDefault()

      if (value.startsWith(ALL)) this.#all(value.slice(ALL.length))
      else if (value.startsWith(WORK) && this.#kept?.query === '') this.#fold(value.slice(WORK.length))

      return
    }

    window.clearTimeout(this.#trying)
    this.#before = theme
    choose(theme)
    this.#close(true)
  }

  #back = (event: PageTransitionEvent) => {
    if (!event.persisted || !this.#isOpen()) return
    this.#before = null
    this.#close(false)
  }

  #resized = () => {
    if (this.#kept) this.#list(this.#kept)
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
    this.#popup?.addEventListener('pointerdown', this.#hold, true)
    this.#popup?.addEventListener('wheel', this.#hold, { passive: true })
    this.addEventListener('click', this.#press)
    this.addEventListener('mousedown', this.#keep)
    this.addEventListener('itemhighlighted', this.#lighted)
    this.addEventListener('valuechange', this.#picked)
    SLIM.addEventListener('change', this.#resized)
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
    this.#popup?.removeEventListener('pointerdown', this.#hold, true)
    this.#popup?.removeEventListener('wheel', this.#hold)
    this.removeEventListener('click', this.#press)
    this.removeEventListener('mousedown', this.#keep)
    this.removeEventListener('itemhighlighted', this.#lighted)
    this.removeEventListener('valuechange', this.#picked)
    SLIM.removeEventListener('change', this.#resized)
    window.removeEventListener('keydown', this.#find)
    window.removeEventListener('pageshow', this.#back)
    document.removeEventListener('pointerdown', this.#outside, true)
    this.#stop()
    window.clearTimeout(this.#saying)
    this.#late?.disconnect()
    this.#names.stop()
  }

  get #waits(): boolean {
    return this.#part('[data-search-body]')?.dataset.wait !== undefined
  }

  #part<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return this.querySelector<T>(selector)
  }

  get #combo(): HTMLElement | null {
    return this.#part('[data-slot="combobox"]')
  }

  #query(): string {
    return this.#input?.value.trim() ?? ''
  }

  #isOpen(): boolean {
    return this.#popup?.matches(':popover-open') ?? false
  }

  #lit(): HTMLElement | null {
    return this.#waits ? null : this.#part('[data-slot="combobox-item"][data-highlighted]')
  }

  #rowOf(item: Element): SearchRow | undefined {
    const id = item.closest<HTMLElement>('[data-search-work]')?.dataset.searchWork

    return [...(this.#kept?.own ?? []), ...(this.#kept?.more ?? [])].find((row) => row.work.id === id)
  }

  #themed(name: string | null | undefined): Theme | null {
    return this.#loaded.state === 'ready' ? (this.#loaded.themes.find((theme) => theme.name === name) ?? null) : null
  }

  #wearing(): Theme | null {
    const theme = chosen()

    return this.#themed(current()) ?? (theme?.name === current() ? theme : null)
  }

  #atEnd(): boolean {
    const input = this.#input

    return input !== null && input.selectionStart === input.value.length && input.selectionEnd === input.value.length
  }

  #consume(event: KeyboardEvent) {
    event.preventDefault()
    event.stopPropagation()
  }

  #stop() {
    window.clearTimeout(this.#trying)
    window.clearTimeout(this.#pausing)
    cancelAnimationFrame(this.#filling)
    this.#pausing = 0
  }

  #reset() {
    this.#moved = false
    this.#keyed = false
    this.#opened = this.#home()?.id ?? ''
    this.#whole.clear()
  }

  #name() {
    const combo = this.#combo
    const worn = this.#home()?.palettes.find((palette) => palette.slug === current())

    if (combo) combo.dataset.value = worn && !builtin(worn) ? worn.name : current()
  }

  #open() {
    if (this.#isOpen()) {
      this.#input?.focus({ preventScroll: true })

      return
    }

    this.#load()
    this.#names.warm()
    this.#before = this.#wearing()
    this.#name()
    this.#reset()
    stretch()
    const tools = this.closest<HTMLElement>('[data-tools]')
    tools?.style.setProperty('--shut-width', `${tools.offsetWidth}px`)
    this.#box?.setAttribute('data-expanded', '')
    this.#button?.setAttribute('aria-expanded', 'true')
    this.#render()

    if (this.#popup) show(this.#popup, 'none')
    this.#part('[data-search-list]')?.scrollTo(0, 0)

    if (this.#combo) begin(this.#combo)
    this.#input?.focus({ preventScroll: true })
  }

  #close(refocus: boolean) {
    if (this.#isOpen() && this.#popup) hide(this.#popup, 'none')
    this.#settle()

    if (refocus) this.#button?.focus({ preventScroll: true })
  }

  #settle() {
    this.#stop()
    this.#putBack()
    this.#before = null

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

  #tryLater(theme: Theme | null) {
    window.clearTimeout(this.#trying)
    this.#trying = window.setTimeout(() => this.#tryOn(theme), TRY_MS)
  }

  #tryOn(theme: Theme | null) {
    if (!this.#isOpen()) return

    if (!theme) {
      this.#putBack()

      return
    }

    if (current() === theme.name) return
    wearShow(theme)
    this.#foot()
  }

  #home(): SearchWork | undefined {
    if (this.#loaded.state !== 'ready') return undefined
    const worn = this.#before?.name ?? current()
    const { works } = this.#loaded.index
    const wears = (palette: SearchPalette) => palette.slug === worn

    return (
      works.find((work) => work.palettes.some((palette) => wears(palette) && builtin(palette))) ??
      works.find((work) => work.palettes.some(wears))
    )
  }

  #view(): SearchView {
    const query = this.#query()
    const loaded = this.#loaded
    const answer = this.#names.answers.get(query)

    const base = {
      query,
      label: answer?.label ?? query,
      worn: this.#before?.name ?? current(),
      own: [],
      more: [],
      make: makePath(answer?.name ?? paletteNameOf(query) ?? null),
      request: answer?.request ?? requestUrl(query),
    }

    if (loaded.state !== 'ready') return { ...base, state: loaded.state === 'failed' ? 'unloaded' : 'loading' }
    const { works, markets } = loaded.index

    if (!query) {
      const home = this.#home()
      const others = works.filter((work) => work !== home && held(work))

      return { ...base, state: 'done', own: [...(home ? [home] : []), ...others].map(wholeOf) }
    }

    const hits = searchWorks(works, query, answer?.works).map((hit): SearchRow => ({ ...hit, market: null }))
    const known = new Set(works.map((work) => work.id))
    const own = hits.filter((hit) => held(hit.work))

    const more = [
      ...hits.filter((hit) => !held(hit.work)),
      ...(answer?.found ?? []).filter((work) => !known.has(work.id)).map(foundRow),
      ...marketsFor(markets, query).map((market) => marketRow(market, works)),
    ]

    const state = answer ? 'none' : this.#names.failed === query ? 'failed' : 'seeking'

    return this.#inPlace({ ...base, state: own.length + more.length > 0 ? 'done' : state, own, more })
  }

  #inPlace(view: SearchView): SearchView {
    const kept = this.#kept

    if (!this.#moved || kept?.query !== view.query) return view
    const rows = [...view.own, ...view.more]
    const again = (was: SearchRow[]) => was.flatMap(({ work }) => rows.filter((row) => row.work.id === work.id))
    const [own, more] = [again(kept.own), again(kept.more)]

    return { ...view, own, more: [...more, ...rows.filter((row) => !own.includes(row) && !more.includes(row))] }
  }

  #render() {
    const view = this.#view()

    this.#popup?.toggleAttribute('data-seeking', this.#names.stalled)

    if (view.state === 'seeking') this.#wait()
    else this.#draw(view)
    this.#foot()
    this.#say(view)
  }

  #wait() {
    const body = this.#part('[data-search-body]')

    if (!body || body.dataset.wait === 'gone') return
    body.dataset.wait = this.#pausing ? 'dim' : 'gone'
    this.#part('[data-search-scroll]')?.toggleAttribute('inert', true)

    if (this.#combo) light(this.#combo, undefined)

    if (this.#pausing) return
    this.#swap('[data-search-none]', null)
    this.#swap('[data-search-ghost]', html(SearchGhost({ state: 'seeking' })))
  }

  #draw(view: SearchView) {
    const { state, query } = view
    const done = state === 'done'
    const scroll = this.#part('[data-search-scroll]')
    const list = this.#part('[data-search-list]')
    const turned = this.#kept !== null && Boolean(this.#kept.query) !== Boolean(query)

    delete this.#part('[data-search-body]')?.dataset.wait
    scroll?.toggleAttribute('hidden', !done)
    scroll?.toggleAttribute('inert', false)
    this.#kept = done ? view : null
    this.#swap('[data-search-ghost]', state === 'loading' ? html(SearchGhost({ state })) : null)
    this.#swap('[data-search-none]', done || state === 'loading' ? null : html(SearchEmpty({ view })))
    this.#still()

    if (!done || !list) {
      list?.replaceChildren()

      return
    }

    list.toggleAttribute('data-still', true)
    this.#list(view, query && !this.#moved ? AT_ONCE : undefined)

    if (!this.#moved) list.scrollTo(0, 0)
    list.getBoundingClientRect()
    list.toggleAttribute('data-still', false)

    if (!this.#isOpen()) return

    if (turned && !reducedMotion()) list.animate({ opacity: [0.4, 1] }, TURN)

    if (!this.#moved && this.#combo) light(this.#combo, this.#first(view))
  }

  #first({ query }: SearchView): HTMLElement | undefined {
    const cells = [...this.querySelectorAll<HTMLElement>('[data-search-list] [data-slot="combobox-item"]')]
    const worn = this.#combo?.dataset.value

    return (
      cells.find((cell) => !query && cell.dataset.value === worn) ??
      cells.find((cell) => query && cell.hasAttribute('data-search-pill')) ??
      cells[0]
    )
  }

  #swap(selector: string, markup: string | null) {
    const holder = this.#part(selector)

    if (!holder) return
    holder.toggleAttribute('hidden', markup === null)

    if (markup !== null) fill(holder, markup)
  }

  #list(view: SearchView, now = Number.POSITIVE_INFINITY) {
    const { own, more, query } = view
    const list = this.#part('[data-search-list]')

    if (!list) return
    const big = query ? this.#leadOf(view) : this.#opened
    const works = (rows: SearchRow[]) => rows.map((row) => () => this.#block(row, view, row.work.id === big))
    const lost = query !== '' && this.#names.failed === query

    const lines = [
      ...works(own),
      ...(more.length > 0 ? [() => this.#line(html(SearchLabel({ markets: more.every((row) => row.market) })))] : []),
      ...works(more),
      ...(lost ? [() => this.#line(html(SearchLost()))] : []),
    ]

    arrange(
      list,
      lines.slice(0, now).map((line) => line()),
    )
    this.#fill(list, lines.slice(now))
  }

  #leadOf({ query, own, more }: SearchView): string {
    const rows = [...own, ...more]

    if (this.#lead.query === query && rows.some((row) => row.work.id === this.#lead.id)) return this.#lead.id
    const lead = own.length > 1 || rows[0]?.market ? undefined : rows[0]
    this.#lead = { query, id: lead?.work.id ?? '' }

    return this.#lead.id
  }

  #fill(list: HTMLElement, lines: (() => HTMLElement)[]) {
    cancelAnimationFrame(this.#filling)

    if (lines.length === 0) return
    this.#filling = requestAnimationFrame(() => {
      list.append(...lines.slice(0, AT_ONCE).map((line) => line()))
      this.#fill(list, lines.slice(AT_ONCE))
    })
  }

  #line(markup: string): HTMLElement {
    const line = this.#lines.get(markup) ?? parsed(markup)

    this.#lines.set(markup, line)

    return line
  }

  #block(row: SearchRow, view: SearchView, big: boolean): HTMLElement {
    const { query } = view
    const { id } = row.work
    const folds = !query
    const block = this.#blocks.get(id) ?? this.#make(row, folds)
    const name = html(SearchName({ row, query }))
    const cast = folds && !big ? '' : this.#cast(row, view, big)

    if (block.name !== name) fill(block.node.querySelector('[data-search-name]'), name)
    block.name = name
    block.node.toggleAttribute('data-folds', folds)
    block.node.toggleAttribute('data-big', big)
    write(block.cell, 'aria-expanded', folds ? String(big) : null)
    write(block.link, 'href', folds ? null : row.work.path)

    if (block.cast === cast) return block.node
    block.cast = cast
    block.node.querySelector('[data-search-cast]:not([data-leaving])')?.remove()

    if (!cast) return block.node
    block.node.append(parsed(cast))
    this.#pictures(block.node)

    return block.node
  }

  #make(row: SearchRow, folds: boolean): Block {
    const node = parsed(html(SearchWorkRow({ row, query: '', links: !folds })))
    const cell = node.querySelector('[data-search-row]') as HTMLElement
    const block = { node, cell, link: cell.firstElementChild as Element, name: '', cast: '' }

    this.#blocks.set(row.work.id, block)
    this.#pictures(node)

    return block
  }

  #cast(row: SearchRow, view: SearchView, big: boolean): string {
    const { work, palettes } = row
    const { query, worn, make, request } = view

    if (work.palettes.length === 0) return big ? html(SearchBare({ make, request })) : ''
    const across = columns()
    const most = across * (big ? SHELF_ROWS : HIT_ROWS)
    const all = this.#whole.has(work.id) || palettes.length <= most + across
    const near = palettes.slice(0, most)
    const mine = query ? undefined : palettes.find((palette) => palette.slug === worn)
    const shown = mine && !near.includes(mine) ? [mine, ...near.slice(0, -1)] : near

    return html(SearchCast({ row, shown: all ? palettes : shown, columns: across, query, worn }))
  }

  #pictures(node: Element) {
    for (const image of node.querySelectorAll<HTMLImageElement>('img[data-src]'))
      if (this.#seen.has(image.dataset.src ?? '')) reveal(image)
      else this.#watch().observe(image)
  }

  #reveal(image: HTMLImageElement) {
    this.#late?.unobserve(image)

    if (image.dataset.src) this.#seen.add(image.dataset.src)
    reveal(image)
  }

  #watch(): IntersectionObserver {
    this.#late ??= new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) if (isIntersecting) this.#reveal(target as HTMLImageElement)
      },
      { root: this.#part('[data-search-list]'), rootMargin: LATE_MARGIN },
    )

    return this.#late
  }

  #fold(id: string) {
    const block = this.#blocks.get(id)
    const view = this.#kept

    if (!block || !view || !this.#combo) return
    this.#moved = true
    light(this.#combo, block.cell)
    this.#opened = this.#opened === id ? '' : id
    this.#slide(block.node, () => this.#list(view))
  }

  #all(id: string) {
    const block = this.#blocks.get(id)
    const view = this.#kept

    if (!block || !view || !this.#combo) return
    const shown = block.node.querySelectorAll('[data-search-pill]').length - 1

    this.#moved = true
    this.#whole.add(id)
    light(this.#combo, block.cell)
    this.#slide(block.node, () => this.#list(view))

    if (this.#keyed)
      light(this.#combo, block.node.querySelectorAll<HTMLElement>('[data-search-pill]')[shown], 'nearest')
  }

  #slide(pinned: HTMLElement, change: () => void) {
    const list = this.#part('[data-search-list]')

    if (!list) return
    this.#slid = performance.now()
    const was = new Map([...list.children].map((one) => [one, one.getBoundingClientRect()]))
    const cast = list.querySelector<HTMLElement>('[data-search-cast]:not([data-leaving])')
    const from = cast?.closest('[data-search-work]')

    this.#still()
    change()
    const frame = list.getBoundingClientRect()
    const top = was.get(pinned)?.top ?? frame.top

    list.scrollTop += pinned.getBoundingClientRect().top - top
    const at = pinned.getBoundingClientRect()
    const below = at.bottom + BRINK - frame.bottom
    const above = at.top - frame.top

    if (above < 0 || below > 0) list.scrollTop += above < 0 ? above : Math.min(below, above)

    if (reducedMotion()) return
    list.toggleAttribute('data-sliding', true)

    for (const [one, before] of was) {
      const now = one.getBoundingClientRect()
      const by = before.top - now.top
      const seen = [before, now].some(({ top: high, bottom }) => bottom > frame.top && high < frame.bottom)

      if (one.isConnected && seen && Math.abs(by) >= 1)
        this.#slides.push(one.animate({ translate: [`0 ${by}px`, '0 0'] }, SLIDE))
    }

    if (cast && from && !cast.isConnected && !from.querySelector('[data-search-cast]')) this.#leave(cast, from)
    const slides = this.#slides

    Promise.allSettled(slides.map((slide) => slide.finished)).then(() => {
      if (this.#slides === slides) this.#still()
    })
  }

  #leave(cast: HTMLElement, from: Element) {
    cast.inert = true
    cast.dataset.leaving = ''
    from.append(cast)
    this.#slides.push(cast.animate({ opacity: [1, 0] }, LEAVE))
  }

  #still() {
    const list = this.#part('[data-search-list]')

    for (const slide of this.#slides.splice(0)) slide.cancel()
    this.#slides = []
    list?.toggleAttribute('data-sliding', false)

    for (const cast of list?.querySelectorAll('[data-leaving]') ?? []) cast.remove()
  }

  #again() {
    if (this.#loaded.state === 'failed') this.#load()
    else this.#names.ask(this.#query())
    this.#render()
  }

  #foot() {
    const query = this.#query()
    const shown = current()
    const trying = this.#isOpen() && this.#before && shown !== this.#before.name ? this.#themed(shown) : null
    const href = query ? allPath(query) : onBrowse() ? null : BROWSE_PATH
    const markup = html(SearchFoot({ href, query, trying, seeking: this.#names.stalled }))

    if (markup === this.#footed) return
    this.#footed = markup
    fill(this.#part('[data-search-foot]'), markup)
  }

  #say(view: SearchView) {
    window.clearTimeout(this.#saying)
    const said = view.query ? this.#words(view) : null

    if (said) this.#saying = window.setTimeout(() => announce(said), SAY_MS)
  }

  #words({ state, query, own, more }: SearchView): Phrase | null {
    if (state === 'none') return phrase`no work or palette matches “${query}”`

    if (state === 'failed') return phrase`couldn't look up “${query}”`

    if (state === 'seeking') return this.#names.stalled ? phrase`looking further for “${query}”` : null

    if (state !== 'done') return null
    const markets = more.filter((row) => row.market).length

    const counts: [count: number, word: string][] = [
      [own.reduce((sum, row) => sum + row.palettes.length, 0), 'palette'],
      [more.length - markets, 'more work'],
      [markets, 'marketplace'],
    ]

    return plain(counts.flatMap(([count, word]) => (count > 0 ? [plural(count, word)] : [])).join(', '))
  }
}

customElements.define('site-search', SiteSearch)
