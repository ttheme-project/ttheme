import { UseRow, windowTitle } from '@/components/work-preview'
import { palettesPath } from '@/lib/gallery'
import { phrase } from '@/lib/phrase'
import { html } from '@/lib/render'
import { useOf } from '@/lib/sessions'
import type { Theme } from '@/lib/themes'
import { wearStyle } from '@/lib/wear'
import { announce, fill, plainClick, readJson } from './dom'
import { afterPaint, palettes } from './palettes'

class WorkPage extends HTMLElement {
  #adds: Record<string, string | null> = {}

  #themes = new Map<string, Theme>()

  #ready: Promise<void> | null = null

  #wanted = ''

  #click = (event: MouseEvent) => {
    const row = (event.target as Element).closest<HTMLAnchorElement>('a[data-pick]')

    if (!row || !plainClick(event)) return
    event.preventDefault()
    this.#pick(row)
  }

  connectedCallback() {
    this.#adds = readJson<Record<string, string | null>>(this, 'script[data-adds]')
    this.addEventListener('click', this.#click)

    if (this.#rows().length > 1) afterPaint(() => void this.#load())
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#click)
  }

  #rows(): HTMLAnchorElement[] {
    return [...this.querySelectorAll<HTMLAnchorElement>('a[data-pick]')]
  }

  #load(): Promise<void> {
    const markets = new Set(this.#rows().map((row) => row.dataset.from ?? ''))

    this.#ready ??= Promise.all([...markets].map((id) => palettes(palettesPath(id)))).then(
      (lists) => {
        for (const theme of lists.flat()) this.#themes.set(theme.id, theme)
      },
      () => {
        this.#ready = null
      },
    )

    return this.#ready
  }

  #pick(row: HTMLAnchorElement) {
    const id = row.dataset.pick ?? ''

    this.#wanted = id

    for (const one of this.#rows())
      if (one === row) one.setAttribute('aria-current', 'true')
      else one.removeAttribute('aria-current')
    const theme = this.#themes.get(id)

    if (theme) return this.#wear(theme)
    void this.#load().then(() => {
      if (this.#wanted !== id) return
      const loaded = this.#themes.get(id)

      if (loaded) this.#wear(loaded)
      else location.assign(row.href)
    })
  }

  #wear(theme: Theme) {
    const worn = this.querySelector('[data-worn]')
    const title = worn?.querySelector('[data-window-title]')

    worn?.setAttribute('style', wearStyle(theme))

    if (title) title.textContent = windowTitle(theme)

    for (const use of worn?.querySelectorAll('[data-live="use"]') ?? []) use.textContent = useOf(theme).text
    fill(this.querySelector('[data-use]'), html(UseRow({ theme, add: this.#adds[theme.marketplace] ?? null })))
    announce(phrase`${theme.name}`)
  }
}

customElements.define('work-page', WorkPage)
