import { spotStyle, type TourArt, TourArtLayer, TourCoach, TourHits, TourThumb } from '@/components/feature-tour'
import { TerminalScreen } from '@/components/terminal'
import { html } from '@/lib/render'
import type { Theme } from '@/lib/themes'
import {
  type Guide,
  guideOf,
  hitsOf,
  type Key,
  linesOf,
  moved,
  opened,
  stepped,
  type Stop,
  STOPS,
  tabbed,
  TOUR_COACH,
  TOUR_PATH,
  type TourData,
  type TourState,
  wornOf,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { morph, readJson, reducedMotion } from './dom'
import { bare, letter } from './keys'

const KEYS = new Map<string, Key>([
  ['ArrowUp', 'up'],
  ['ArrowDown', 'down'],
  ['ArrowLeft', 'left'],
  ['ArrowRight', 'right'],
  ['Enter', 'enter'],
  ['Escape', 'esc'],
  [' ', 'space'],
])

const TABS = ['1', '2', '3']

const OVER_PAGE = '[data-dock]:popover-open, dialog[open]'

function stopOf(value: string | undefined): Stop | undefined {
  return STOPS.find((stop) => stop === value)
}

class FeatureTour extends HTMLElement {
  #cast: Theme[] = []
  #names: string[] = []
  #arts: Record<string, TourArt> = {}
  #data: TourData | null = null
  #state: TourState | null = null
  #closing = false
  #said = ''
  #settled = false
  #seen = false
  #turn = 0
  #view: IntersectionObserver | null = null

  #openChange = (event: CustomEvent<{ open: boolean }>) => {
    const root = event.target

    if (!(root instanceof HTMLDetailsElement) || !root.dataset.tourStop) return

    if (!event.detail.open) {
      if (!this.#closing) event.preventDefault()

      return
    }

    const stop = stopOf(root.dataset.tourStop)

    if (!stop || !this.#state) return
    this.#closeOthers(root)
    this.#paint(opened(this.#state, stop, this.#names), true)
  }

  #change = (event: Event) => {
    const input = event.target

    if (!(input instanceof HTMLInputElement) || input.name !== 'terminal-tab' || !this.#state) return
    this.#paint(tabbed(this.#state, Number(input.value), this.#names), false)
  }

  #click = (event: MouseEvent) => {
    const hit = (event.target as Element).closest<HTMLElement>('[data-tour-hit]')

    if (!hit || !this.#state || !this.#data) return

    if (hit.dataset.key) this.#press(hit.dataset.key as Key)
    else if (hit.dataset.to) this.#paint(moved(this.#state, hit.dataset.to, this.#data), false)
  }

  #coach = () => {
    const coach = this.querySelector<HTMLElement>(`#${TOUR_COACH}`)

    if (!coach) return
    const open = coach.matches(':popover-open')

    if (!this.#seen && open) coach.hidePopover()
    else if (this.#seen && this.#settled && !open && !document.querySelector(OVER_PAGE)) coach.showPopover()
  }

  #keydown = (event: KeyboardEvent) => {
    if (!(event.target as Element).closest('[data-tour-body]') || !this.#state) return

    if (event.altKey && !event.metaKey && !event.ctrlKey && letter(event, 'c')) {
      if (this.#press('altc')) event.preventDefault()

      return
    }

    if (!bare(event)) return
    const tab = TABS.indexOf(event.key)

    if (tab >= 0) {
      event.preventDefault()
      this.#pickTab(tab)

      return
    }

    const key = KEYS.get(event.key)

    if (key && this.#press(key)) event.preventDefault()
  }

  connectedCallback() {
    this.#cast = readJson<Theme[]>(document.body, 'script[data-cast]')
    this.#names = this.#cast.map((theme) => theme.name)
    this.#arts = readJson<Record<string, TourArt>>(this, 'script[data-tour-arts]')
    const first = this.#names[0] ?? ''
    this.#state = { stop: 'tab', tab: 0, frame: `use-${first}`, worn: first, applied: null }
    this.addEventListener('openchange', this.#openChange)
    this.addEventListener('change', this.#change)
    this.addEventListener('click', this.#click)
    this.addEventListener('keydown', this.#keydown)
    document.addEventListener('toggle', this.#coach, true)
    document.addEventListener('close', this.#coach, true)
    this.#view = new IntersectionObserver(
      (entries) => {
        this.#seen = (entries.at(-1)?.intersectionRatio ?? 0) >= 0.5
        this.#coach()
      },
      { threshold: [0, 0.5, 1] },
    )
    const frame = this.querySelector('[data-tour-window]')

    if (frame) this.#view.observe(frame)
    void this.#load()
  }

  disconnectedCallback() {
    this.removeEventListener('openchange', this.#openChange)
    this.removeEventListener('change', this.#change)
    this.removeEventListener('click', this.#click)
    this.removeEventListener('keydown', this.#keydown)
    document.removeEventListener('toggle', this.#coach, true)
    document.removeEventListener('close', this.#coach, true)
    this.#view?.disconnect()
  }

  async #load() {
    const response = await fetch(TOUR_PATH)

    if (!response.ok) return
    this.#data = (await response.json()) as TourData

    if (this.#state) this.#paint(this.#state, false)
  }

  #closeOthers(opened: HTMLDetailsElement) {
    this.#closing = true

    for (const other of this.querySelectorAll<HTMLDetailsElement>('details[data-tour-stop][data-open]'))
      if (other !== opened) other.querySelector<HTMLElement>(':scope > summary')?.click()

    this.#closing = false
  }

  #pickTab(tab: number) {
    const input = this.querySelector<HTMLInputElement>(`input[name="terminal-tab"][value="${tab}"]`)

    if (!input || !this.#state) return
    input.checked = true
    this.#paint(tabbed(this.#state, tab, this.#names), false)
  }

  #press(key: Key): boolean {
    if (!this.#state || !this.#data) return false
    const next = stepped(this.#state, key, this.#data)

    if (!next) return false
    this.#paint(next, false)

    return true
  }

  #paint(state: TourState, moved: boolean) {
    this.#state = state

    if (!this.#data) return
    const data = this.#data
    const worn = wornOf(state, data, this.#names)
    const theme = this.#cast.find((one) => one.name === worn)
    const art = this.#arts[worn] ?? this.#arts[this.#names[0] ?? '']

    if (!art) return

    if (theme) this.querySelector('[data-tour-window]')?.setAttribute('style', wearStyle(theme))
    const frame = data.frames[state.frame]
    const guide = guideOf(state, data)
    const screen = this.querySelector('[data-tour-screen]')
    morph(this.querySelector('[data-tour-art]'), html(<TourArtLayer art={art} />))
    this.querySelector('[data-tour-grid]')?.setAttribute('style', spotStyle(guide.spot))
    morph(screen, html(<TerminalScreen lines={linesOf(frame)} decorative />))
    morph(this.querySelector('[data-tour-pic]'), html(<TourThumb thumb={frame?.thumb} art={art} />))
    morph(this.querySelector('[data-tour-hits]'), html(<TourHits hits={hitsOf(state, data)} />))

    if (moved && !reducedMotion())
      screen?.firstElementChild?.animate(
        [
          { opacity: 0, translate: '0 6px' },
          { opacity: 1, translate: '0 0' },
        ],
        {
          duration: 280,
          easing: 'cubic-bezier(.3,.7,.2,1)',
        },
      )

    this.#tell(guide)
  }

  #tell(guide: Guide) {
    const said = JSON.stringify(guide)

    if (said === this.#said) return
    this.#said = said
    this.#settled = false
    const coach = this.querySelector<HTMLElement>(`#${TOUR_COACH}`)

    if (coach?.matches(':popover-open')) coach.hidePopover()
    morph(coach, html(<TourCoach guide={guide} />))
    const turn = ++this.#turn

    const moving = (this.querySelector('[data-tour-grid]')?.getAnimations({ subtree: true }) ?? []).flatMap(
      (animation) =>
        animation.effect?.getComputedTiming().iterations === Number.POSITIVE_INFINITY ? [] : [animation.finished],
    )

    void Promise.allSettled(moving).then(() => {
      if (turn !== this.#turn) return
      this.#settled = true
      this.#coach()
    })
  }
}

customElements.define('feature-tour', FeatureTour)
