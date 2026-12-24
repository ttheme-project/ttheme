import { THUMB_SIZES, WorkThumb } from '@/components/work-parts'
import { alsoIn, categoriesFrom, type CategorySlug, GENRE_KEY, GENRES, genresFrom, placesLabel } from '@/lib/categories'
import type { FoundWork } from '@/lib/found'
import { type Filters, matches, ORDERS, type Ranked, type Searchable, type Sort, START } from '@/lib/gallery'
import { makePath, type NamesAnswer } from '@/lib/names'
import { around, type Phrase, phrase, plain } from '@/lib/phrase'
import { html } from '@/lib/render'
import { said } from '@/lib/search'
import { plural } from '@/lib/utils'
import { workPath, WORN_FACETS } from '@/lib/works'
import { paletteNameOf } from '../../src/core/names.ts'
import { announce, fill, readJson, say } from './dom'
import { NameLookup } from './names'
import { tileScrub } from './tile-scrub'
import type { PressedChange } from './ui/change'
import { press } from './ui/pressed'

interface Market {
  id: string
  text: string
}

function palettesOf(card: HTMLElement): Searchable[] {
  const works = card.dataset.work ? [card.dataset.work] : []

  return (card.dataset.search ?? '').split('\n').map((text) => ({ text, works }))
}

function rankOf(card: HTMLElement): Ranked {
  return { id: card.dataset.shelf ?? '', stars: Number(card.dataset.stars), pushedAt: card.dataset.pushed ?? '' }
}

abstract class Browse extends HTMLElement {
  protected filters: Filters = { ...START }

  protected emptyTitle: Phrase | null = null
  protected names = new NameLookup((asked) => this.#answered(asked))
  #request = ''
  #sorted = ''
  #unscrub = () => {}

  #change = (event: Event) => {
    const { name, value } = event.target as HTMLInputElement

    if (name !== 'sort') return
    this.#sorted = value
    this.order(value)
  }

  #check = () => {
    const input = this.querySelector<HTMLInputElement>(`input[name="sort"][value="${this.#sorted}"]`)

    if (input) input.checked = true
  }

  connectedCallback() {
    this.addEventListener('change', this.#change)
    this.#unscrub = tileScrub(this)
    const query = (new URLSearchParams(location.search).get('q') ?? '').trim()

    this.#sorted = this.querySelector<HTMLInputElement>('input[name="sort"]')?.value ?? ''
    this.#check()
    window.addEventListener('pageshow', this.#check)
    this.filters = { ...START, query }
    this.#request = this.querySelector('[data-request]')?.getAttribute('href') ?? ''

    if (query) this.names.ask(query)
    this.#carry()
    this.#chip()
    this.render()
  }

  disconnectedCallback() {
    this.removeEventListener('change', this.#change)
    window.removeEventListener('pageshow', this.#check)
    this.#unscrub()
    this.names.stop()
  }

  protected abstract render(): void

  protected abstract order(sort: string): void

  protected abstract summary(): Phrase

  protected get query(): string {
    return this.filters.query.trim()
  }

  protected get naming(): string {
    return this.names.naming
  }

  protected get stalled(): boolean {
    return this.names.stalled
  }

  protected get answers(): Map<string, NamesAnswer> {
    return this.names.answers
  }

  protected hint(text: Phrase | null) {
    const hint = this.querySelector<HTMLElement>('[data-hint]')

    if (!hint) return
    hint.hidden = text === null

    if (text !== null) say(hint.querySelector('[data-hint-text]'), text)
  }

  protected empty(shown: boolean, within = '') {
    const empty = this.querySelector('[data-empty]')

    if (shown) {
      empty?.toggleAttribute('hidden', true)

      return
    }

    const query = this.query
    const naming = query !== '' && this.naming === query
    const waiting = naming && !this.stalled

    empty?.toggleAttribute('hidden', waiting)

    if (waiting) return
    const answer = this.answers.get(query)
    const title = this.querySelector('[data-empty-title]')
    const text = this.querySelector<HTMLElement>('[data-empty-text]')
    const face = this.querySelector<HTMLElement>('[data-empty-face]')
    const ask = this.querySelector<HTMLElement>('[data-empty-ask]')
    const every = this.querySelector<HTMLElement>('[data-empty-every]')

    this.emptyTitle = naming
      ? phrase`Looking up “${query}”…`
      : within
        ? around(`No ${within} work matches “`, query, '”')
        : query
          ? answer?.found.length
            ? phrase`No palettes for “${answer.label}” yet`
            : phrase`No work called “${answer?.label ?? query}” yet`
          : plain('No palettes yet')
    say(title, this.emptyTitle)

    if (every) every.hidden = naming

    if (text) {
      text.hidden = naming || within !== ''
      text.textContent =
        query && this.names.failed === query
          ? 'The name lookup did not answer — ask for one, or make it yourself.'
          : 'Look for its work by title, ask for one, or make it yourself.'
    }

    if (face) face.hidden = naming

    if (ask) ask.hidden = naming || within !== ''
    this.querySelector('[data-request]')?.setAttribute('href', answer?.request ?? this.#requestOf(query))
    this.querySelector('[data-make]')?.setAttribute(
      'href',
      makePath(answer?.name ?? (query ? (paletteNameOf(query) ?? null) : null)),
    )
  }

  #requestOf(query: string): string {
    if (!query || !this.#request) return this.#request
    const url = new URL(this.#request)
    url.searchParams.set('character', query)

    return url.href
  }

  #carry() {
    const query = this.query

    for (const link of this.querySelectorAll<HTMLAnchorElement>('[data-lens], [data-hint-link], [data-keep-query]')) {
      const target = new URL(link.href)

      if (query) target.searchParams.set('q', query)
      else target.searchParams.delete('q')
      link.href = `${target.pathname}${target.search}`
    }
  }

  #chip() {
    const line = this.querySelector<HTMLElement>('[data-asked-for]')

    if (!line) return
    line.hidden = this.query === ''
    const text = line.querySelector('[data-clear-text]')

    if (text) text.textContent = `“${this.query}”`
  }

  #answered(asked: string) {
    if (asked !== this.query) return
    this.filters = { ...this.filters, named: this.names.named(asked) }
    this.render()

    if (this.naming !== asked) announce(this.summary())
  }
}

class BrowseWorks extends Browse {
  #markets: Market[] = []
  #genres = new Set<string>()
  #shown = 0

  #pressed = (event: CustomEvent<PressedChange>) => {
    const genre = (event.detail.trigger as HTMLElement).dataset.value ?? ''

    if (event.detail.pressed) this.#genres.add(genre)
    else this.#genres.delete(genre)
    this.#rememberGenres()
    this.render()
    announce(this.summary())
  }

  connectedCallback() {
    this.#markets = readJson<Market[]>(this, 'script[data-markets]')
    const asked = new URLSearchParams(location.search).getAll(GENRE_KEY)

    for (const toggle of this.#genreToggles()) {
      const genre = toggle.dataset.value ?? ''
      const on = asked.includes(genre)

      press(toggle, on)

      if (on) this.#genres.add(genre)
    }

    this.addEventListener('pressedchange', this.#pressed)
    super.connectedCallback()
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this.removeEventListener('pressedchange', this.#pressed)
  }

  #items(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[data-tiles] > [data-work]')]
  }

  #genreToggles(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[data-genre-filter] [data-slot="toggle"]')]
  }

  #rememberGenres() {
    const url = new URL(location.href)

    url.searchParams.delete(GENRE_KEY)

    for (const { slug } of GENRES) if (this.#genres.has(slug)) url.searchParams.append(GENRE_KEY, slug)

    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }

  #genresOf(item: HTMLElement): string[] {
    return (item.dataset.genres ?? '').split(' ')
  }

  #wanted(item: HTMLElement): boolean {
    return this.#genres.size === 0 || this.#genresOf(item).some((genre) => this.#genres.has(genre))
  }

  #place(found: readonly FoundWork[]) {
    const list = this.querySelector<HTMLElement>('[data-found-tiles]')

    if (!list) return
    list.hidden = found.length === 0

    const tiles = found.map((work) => {
      const known = list.querySelector<HTMLElement>(`:scope > [data-work="${CSS.escape(work.id)}"]`)

      if (known) return known
      const tile = document.createElement('li')
      tile.className = 'grid'
      tile.dataset.work = work.id
      fill(
        tile,
        html(
          WorkThumb({
            href: workPath(work.id),
            name: work.name,
            native: work.native,
            lang: work.lang,
            dots: [],
            art: work.art,
            facets: WORN_FACETS,
            sizes: THUMB_SIZES,
            also: this.dataset.slug ? alsoIn(work.places, this.dataset.slug as CategorySlug) : placesLabel(work.places),
          }),
        ),
      )

      return tile
    })

    if (list.children.length !== tiles.length || tiles.some((tile, at) => list.children[at] !== tile))
      list.replaceChildren(...tiles)
  }

  #fits(work: FoundWork): boolean {
    const within = this.dataset.slug

    if (within === undefined) return true
    const held = genresFrom(work.places)

    return (
      categoriesFrom(work.places).some((category) => category === within) &&
      (this.#genres.size === 0 || held.some((genre) => this.#genres.has(genre)))
    )
  }

  #count(hits: readonly HTMLElement[]) {
    const within = this.dataset.slug
    const held = new Map<string, Set<string>>()

    for (const item of hits)
      for (const key of ['', item.closest<HTMLElement>('[data-group]')?.dataset.group ?? '', ...this.#genresOf(item)])
        held.set(key, (held.get(key) ?? new Set()).add(item.dataset.work ?? ''))

    for (const count of this.querySelectorAll<HTMLElement>('[data-count-of]')) {
      const key = count.dataset.countOf ?? ''
      const here = within === undefined || key === within || count.closest('[data-genre-filter]') !== null

      count.dataset.whole ??= count.textContent
      count.textContent = this.query === '' ? count.dataset.whole : here ? String(held.get(key)?.size ?? 0) : ''
    }
  }

  #said(item: HTMLElement): boolean {
    const query = this.query.toLowerCase()

    return !query || said(item.dataset.search ?? '', (item.dataset.names ?? '').split('\n'), query)
  }

  #hit(item: HTMLElement): boolean {
    return this.#said(item) || this.filters.named.includes(item.dataset.work ?? '')
  }

  protected render() {
    const items = this.#items()
    const query = this.query
    const within = this.dataset.category ?? ''
    const works = new Set<string>()
    const hits: HTMLElement[] = []

    for (const item of items) {
      const hit = this.#hit(item)
      const on = hit && this.#wanted(item)

      item.hidden = !on

      if (on) works.add(item.dataset.work ?? '')

      if (hit) hits.push(item)
    }

    this.#count(hits)

    for (const group of this.querySelectorAll<HTMLElement>('[data-group]')) {
      const visible = [...group.querySelectorAll<HTMLElement>('[data-tiles] > [data-work]')].filter(
        (item) => !item.hidden,
      ).length

      group.hidden = visible === 0
      const count = group.querySelector('[data-group-count]')

      if (count) count.textContent = String(visible)
    }

    const shown = works.size

    this.#shown = shown
    const summary = this.querySelector<HTMLElement>('[data-summary]')

    if (summary) {
      const count = summary.querySelector('[data-summary-count]')
      const text = summary.querySelector('[data-summary-text]')

      summary.hidden = query === '' || shown === 0

      if (count) count.textContent = String(shown)

      if (text) text.textContent = `${shown === 1 ? 'work' : 'works'} for`
    }

    this.querySelector('[data-pending]')?.toggleAttribute(
      'hidden',
      !(shown > 0 && this.stalled && this.naming === query),
    )

    const lower = query.toLowerCase()
    const markets = lower.length > 1 ? this.#markets.filter((market) => market.text.includes(lower)) : []

    this.hint(
      markets.length === 0
        ? null
        : markets.length === 1
          ? phrase`${markets[0]?.id ?? ''} is a marketplace`
          : around(`${plural(markets.length, 'marketplace')} match “`, query, '”'),
    )

    const found = this.names.found(query, [...works]).filter((work) => this.#fits(work))

    this.#place(found)
    this.empty(shown > 0, found.length > 0 ? '' : within)
  }

  protected order(sort: string) {
    const at = (item: HTMLElement) => Number(item.dataset.order)

    for (const list of this.querySelectorAll('[data-tiles]')) {
      const items = [...list.querySelectorAll<HTMLElement>(':scope > [data-work]')]

      list.append(
        ...(sort === 'palettes'
          ? items.toSorted((a, b) => Number(b.dataset.palettes) - Number(a.dataset.palettes) || at(a) - at(b))
          : items.toSorted((a, b) => at(a) - at(b))),
      )
    }
  }

  protected summary(): Phrase {
    return this.#shown > 0 ? plain(plural(this.#shown, 'work')) : (this.emptyTitle ?? plain('no work matches'))
  }
}

class BrowseMarketplaces extends Browse {
  #shown = 0

  #seen = new Set<Element>()

  #spy: IntersectionObserver | null = null

  connectedCallback() {
    super.connectedCallback()
    const top = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0

    this.#spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) this.#seen.add(entry.target)
          else this.#seen.delete(entry.target)
        this.#mark()
      },
      { rootMargin: `-${Math.ceil(top) + 1}px 0px -60% 0px` },
    )

    for (const shelf of this.#shelves()) this.#spy.observe(shelf)
  }

  disconnectedCallback() {
    super.disconnectedCallback()
    this.#spy?.disconnect()
    this.#seen.clear()
  }

  #shelves(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[data-shelves] > [data-shelf]')]
  }

  #rows(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[data-shelf-list] > [data-shelf]')]
  }

  #mark() {
    const current = this.#shelves().find((shelf) => this.#seen.has(shelf))

    if (!current) return

    for (const row of this.#rows())
      if (row.dataset.shelf === current.dataset.shelf) row.setAttribute('aria-current', 'location')
      else row.removeAttribute('aria-current')
  }

  protected render() {
    const shelves = this.#shelves()
    const rows = this.#rows()
    const cards = shelves.map((shelf) => [...shelf.querySelectorAll<HTMLElement>('[data-stack]')])
    const members = cards.map((group) => group.map(palettesOf))
    const filtering = this.query !== ''
    const works = new Set<string>()
    let shown = 0

    for (const [index, shelf] of shelves.entries()) {
      const group = cards[index] ?? []
      let visible = 0

      for (const [at, card] of group.entries()) {
        const on = (members[index]?.[at] ?? []).some((palette) => matches(palette, this.filters))

        card.hidden = !on || (!filtering && card.hasAttribute('data-rest'))

        if (!on) continue
        visible += 1

        if (card.dataset.work) works.add(card.dataset.work)
      }

      const count = shelf.querySelector('[data-works-count]')
      const every = shelf.querySelector<HTMLElement>('[data-every]')
      const row = rows.find((one) => one.dataset.shelf === shelf.dataset.shelf)

      if (count) count.textContent = filtering ? `${visible} of ${group.length}` : String(group.length)

      if (every) every.hidden = filtering
      shelf.toggleAttribute('data-asked', filtering)
      shelf.hidden = visible === 0

      if (row) row.hidden = visible === 0

      if (visible > 0) shown += 1
    }

    this.#shown = shown
    this.hint(
      filtering && works.size > 0
        ? around(`${plural(works.size, 'work')} for “`, this.query, '” in these marketplaces')
        : null,
    )
    this.empty(shown > 0)
  }

  protected order(sort: string) {
    for (const list of this.querySelectorAll('[data-shelves], [data-shelf-list]')) {
      const cards = [...list.querySelectorAll<HTMLElement>(':scope > [data-shelf]')]

      list.append(...cards.toSorted((a, b) => ORDERS[sort as Sort](rankOf(a), rankOf(b))))
    }

    this.#mark()
  }

  protected summary(): Phrase {
    return this.#shown > 0
      ? plain(plural(this.#shown, 'marketplace'))
      : (this.emptyTitle ?? plain('no marketplace matches'))
  }
}

customElements.define('browse-works', BrowseWorks)

customElements.define('browse-marketplaces', BrowseMarketplaces)
