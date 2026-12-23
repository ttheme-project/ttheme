import { CastAsking, CastFailed, CastNone, Member } from '@/components/cast-members'
import type { FoundMember } from '@/lib/found'
import { type CastAnswer, castPath, NAME_PAUSE } from '@/lib/names'
import { phrase, plain } from '@/lib/phrase'
import { html } from '@/lib/render'
import { plural } from '@/lib/utils'
import { announce, fill, parsed } from './dom'
import { composing } from './keys'

class CastSearch extends HTMLElement {
  #pause = 0

  #asking: AbortController | null = null

  #input = () => {
    const query = this.querySelector('input')?.value.trim() ?? ''

    this.#stop()
    const held = this.#filter(query.toLowerCase())

    if (!query) return this.#note('')

    if (!this.hasAttribute('data-findable')) return this.#none(query, held)
    this.#note(held === 0 ? html(CastAsking({ query })) : '')
    this.#pause = window.setTimeout(() => this.#ask(query), NAME_PAUSE)
  }

  #enter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || composing(event) || !(event.target instanceof HTMLInputElement)) return
    event.preventDefault()

    if (event.target.value.trim()) this.querySelector<HTMLElement>('[data-names]:not([hidden]) > a[data-pick]')?.click()
  }

  connectedCallback() {
    this.addEventListener('input', this.#input)
    this.addEventListener('keydown', this.#enter)
  }

  disconnectedCallback() {
    this.removeEventListener('input', this.#input)
    this.removeEventListener('keydown', this.#enter)
    this.#stop()
  }

  get #work(): string {
    return this.dataset.name ?? ''
  }

  #stop() {
    window.clearTimeout(this.#pause)
    this.#asking?.abort()
    this.#asking = null
  }

  #note(markup: string) {
    const note = this.querySelector<HTMLElement>('[data-cast-note]')

    note?.toggleAttribute('hidden', markup === '')
    fill(note, markup)
  }

  #none(query: string, shown: number) {
    this.#note(shown === 0 ? html(CastNone({ query, work: this.#work })) : '')
    announce(shown === 0 ? phrase`no “${query}” in ${this.#work}` : plain(plural(shown, 'character')))
  }

  #filter(asked: string): number {
    let held = 0

    for (const row of this.querySelectorAll<HTMLElement>('[data-names]')) {
      if (row.hasAttribute('data-found')) {
        row.remove()

        continue
      }

      row.hidden = !(row.dataset.names ?? '').includes(asked)

      if (!row.hidden) held += 1
    }

    return held
  }

  #place(cast: readonly FoundMember[]): number {
    const rows = [...this.querySelectorAll<HTMLElement>('[data-names]')]
    const request = this.querySelector('[data-request]')
    const lang = this.dataset.lang || null

    for (const member of cast) {
      const known = rows.filter((row) =>
        member.palette === null
          ? row.dataset.member === member.name
          : row.querySelector<HTMLElement>('a[data-who]')?.dataset.who === member.palette,
      )

      if (known.length === 0) request?.before(parsed(html(Member({ member, lang, found: true }))))

      for (const row of known) row.hidden = false
    }

    return this.querySelectorAll('[data-names]:not([hidden])').length
  }

  #ask(query: string) {
    const asking = new AbortController()

    this.#asking = asking
    fetch(castPath(this.dataset.work ?? '', query), { signal: asking.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))

        return response.json() as Promise<CastAnswer>
      })
      .then(
        ({ cast }) => {
          if (this.#asking === asking) this.#none(query, this.#place(cast))
        },
        () => {
          if (this.#asking !== asking || asking.signal.aborted) return
          const shown = this.querySelectorAll('[data-names]:not([hidden])').length

          this.#note(shown === 0 ? html(CastFailed()) : '')
        },
      )
  }
}

customElements.define('cast-search', CastSearch)
