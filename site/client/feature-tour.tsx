import { TourScreen } from '@/components/feature-tour'
import { html } from '@/lib/render'
import type { Theme } from '@/lib/themes'
import {
  type Edge,
  EDGES,
  FIRST_STATE,
  type Place,
  PLACES,
  type Preset,
  PRESETS,
  shownTheme,
  type Stop,
  STOPS,
  tabsOf,
  TOUR,
  type TourState,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { morph, readJson, reducedMotion } from './dom'

function oneOf<T extends string>(values: readonly T[], value: string | undefined): T | undefined {
  return values.find((one) => one === value)
}

class FeatureTour extends HTMLElement {
  #cast: Theme[] = []
  #state: TourState = { ...FIRST_STATE }
  #tab = 0
  #closing = false

  #openChange = (event: CustomEvent<{ open: boolean }>) => {
    const root = event.target

    if (!(root instanceof HTMLDetailsElement) || !root.dataset.tourStop) return

    if (!event.detail.open) {
      if (!this.#closing) event.preventDefault()

      return
    }

    const stop = oneOf(STOPS, root.dataset.tourStop)

    if (!stop) return
    this.#closeOthers(root)
    this.#state = { ...this.#state, stop }
    this.#paint(true)
  }

  #valueChange = (event: CustomEvent<{ value: string }>) => {
    const group = (event.target as Element).closest<HTMLElement>('[data-tour-choice]')
    const { value } = event.detail

    if (group?.dataset.tourChoice === 'picture') {
      const edge = oneOf<Edge>(EDGES, value)

      if (edge) this.#state = { ...this.#state, edge }
    } else if (group?.dataset.tourChoice === 'pin') {
      const place = oneOf<Place>(PLACES, value)

      if (place) this.#state = { ...this.#state, place }
    } else if (group?.dataset.tourChoice === 'preset') {
      const preset = oneOf<Preset>(PRESETS, value)

      if (preset) this.#state = { ...this.#state, preset }
    } else {
      return
    }

    this.#paint(false)
  }

  #change = (event: Event) => {
    const input = event.target

    if (!(input instanceof HTMLInputElement)) return

    if (input.name === 'terminal-tab') {
      this.#tab = Number(input.value)
      this.#paint(false)
    }
  }

  #input = (event: Event) => {
    const input = event.target

    if (!(input instanceof HTMLInputElement) || !input.matches('[data-tour-strength]')) return
    this.#state = { ...this.#state, strength: Number(input.value) }
    this.#paint(false)
  }

  connectedCallback() {
    this.#cast = readJson<Theme[]>(document.body, 'script[data-cast]')
    this.addEventListener('openchange', this.#openChange)
    this.addEventListener('valuechange', this.#valueChange)
    this.addEventListener('change', this.#change)
    this.addEventListener('input', this.#input)
  }

  disconnectedCallback() {
    this.removeEventListener('openchange', this.#openChange)
    this.removeEventListener('valuechange', this.#valueChange)
    this.removeEventListener('change', this.#change)
    this.removeEventListener('input', this.#input)
  }

  #closeOthers(opened: HTMLDetailsElement) {
    this.#closing = true

    for (const other of this.querySelectorAll<HTMLDetailsElement>('details[data-tour-stop][data-open]')) {
      if (other !== opened) other.querySelector<HTMLElement>(':scope > summary')?.click()
    }

    this.#closing = false
  }

  get #tabTheme(): Theme {
    return (tabsOf(this.#cast)[this.#tab] ?? this.#cast[0]) as Theme
  }

  #paint(moved: boolean) {
    const tab = this.#tabTheme
    const { stop } = this.#state
    this.querySelector('[data-tour-window]')?.setAttribute('style', wearStyle(shownTheme(this.#cast, tab, this.#state)))
    const label = this.querySelector('[data-tour-label]')

    if (label) label.textContent = TOUR.find((one) => one.id === stop)?.window ?? ''

    for (const group of this.querySelectorAll<HTMLElement>('[data-tour-controls]'))
      group.hidden = group.dataset.tourControls !== stop

    this.#paintArt(tab, stop)
    const screen = this.querySelector('[data-tour-screen]')
    morph(screen, html(<TourScreen cast={this.#cast} tab={tab} state={this.#state} />))

    if (moved && !reducedMotion())
      for (const pre of screen?.querySelectorAll('pre') ?? [])
        pre.animate(
          [
            { opacity: 0, translate: '0 6px' },
            { opacity: 1, translate: '0 0' },
          ],
          {
            duration: 280,
            easing: 'cubic-bezier(.3,.7,.2,1)',
          },
        )
  }

  #paintArt(tab: Theme, stop: Stop) {
    const art = this.querySelector<HTMLElement>('[data-tour-art]')

    if (!art) return
    art.hidden = stop !== 'picture'
    art.dataset.edge = this.#state.edge
    art.style.setProperty('--strength', String(this.#state.strength / 100))

    for (const who of art.querySelectorAll<HTMLElement>('[data-tour-who]'))
      who.toggleAttribute('data-off', who.dataset.tourWho !== tab.name)

    for (const credit of this.querySelectorAll<HTMLElement>('[data-tour-credit]'))
      credit.hidden = credit.dataset.tourCredit !== tab.name
  }
}

customElements.define('feature-tour', FeatureTour)
