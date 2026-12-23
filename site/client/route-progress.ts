import { ROUTE_KEY } from '@/lib/route-progress'
import { pageLink, plainClick } from './dom'

const LIMIT_MS = 10_000

const HELD_MS = 1000

const LATE_MS = 100

const WEBKIT = 'GestureEvent' in window

function mark(nav: number, at: number | null) {
  try {
    sessionStorage.setItem(ROUTE_KEY, JSON.stringify({ nav, at }))
  } catch {}
}

function unmark() {
  try {
    sessionStorage.removeItem(ROUTE_KEY)
  } catch {}
}

class RouteProgress extends HTMLElement {
  #origin = 0
  #turn = 0
  #limit = 0
  #drawn = false

  connectedCallback() {
    if (!('navigation' in window)) return
    window.navigation.addEventListener('navigate', this.#navigate)
    window.addEventListener('pageshow', this.#restored)

    if (WEBKIT) document.addEventListener('pointerdown', this.#press, { capture: true, passive: true })
    this.addEventListener('animationend', this.#settle)
    this.addEventListener('animationcancel', this.#settle)

    if ('arriving' in document.documentElement.dataset) this.#settle()
  }

  disconnectedCallback() {
    if (!('navigation' in window)) return
    window.navigation.removeEventListener('navigate', this.#navigate)
    window.removeEventListener('pageshow', this.#restored)
    document.removeEventListener('pointerdown', this.#press, { capture: true })
    this.removeEventListener('animationend', this.#settle)
    this.removeEventListener('animationcancel', this.#settle)
    clearTimeout(this.#limit)
  }

  #press = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || this.dataset.state !== undefined) return

    if (!plainClick(event) || !pageLink(event.target)) return
    const turn = ++this.#turn
    const held = new AbortController()
    const { signal } = held

    const release = () => {
      held.abort()
      setTimeout(() => {
        if (turn === this.#turn) this.#idle()
      }, LATE_MS)
    }

    this.#start('held')
    this.#frame(turn)
    clearTimeout(this.#limit)
    this.#limit = setTimeout(release, HELD_MS)

    for (const type of ['pointerup', 'pointercancel', 'dragstart']) {
      window.addEventListener(type, release, { capture: true, passive: true, signal })
    }
  }

  #navigate = (event: NavigateEvent) => {
    const { destination, navigationType } = event
    const { origin, pathname } = new URL(destination.url)

    if (event.downloadRequest !== null || origin !== location.origin) return

    if (destination.sameDocument) {
      if (navigationType !== 'replace' && pathname !== location.pathname) this.#sweep()

      return
    }

    const turn = ++this.#turn
    const nav = Date.now()

    this.#start('going')
    mark(nav, this.#drawn ? this.#origin : null)
    this.#frame(turn, () => mark(nav, this.#origin))
    clearTimeout(this.#limit)
    this.#limit = setTimeout(() => this.#end(turn, 'done'), LIMIT_MS)
    event.signal.addEventListener('abort', () => setTimeout(() => this.#end(turn, 'stopped')), { once: true })
  }

  #start(state: 'held' | 'going') {
    if (this.dataset.state === undefined) {
      this.#origin = Date.now()
      this.#drawn = false
    }

    delete document.documentElement.dataset.arriving
    this.dataset.state = state
  }

  #frame(turn: number, then?: () => void) {
    requestAnimationFrame(() => {
      if (turn !== this.#turn) return
      this.#drawn = true
      then?.()
    })
  }

  #end(turn: number, state: 'stopped' | 'done') {
    if (turn !== this.#turn) return
    this.#turn++
    clearTimeout(this.#limit)
    unmark()
    this.dataset.state = state
  }

  #sweep() {
    const { dataset } = document.documentElement
    const turn = ++this.#turn

    clearTimeout(this.#limit)
    unmark()
    this.#idle()

    for (const animation of this.getAnimations()) animation.cancel()
    this.style.setProperty('--route-from', '0')
    dataset.arriving = ''
    this.#frame(turn, () =>
      this.#frame(turn, () => {
        dataset.arriving = 'done'
      }),
    )
  }

  #idle() {
    this.#drawn = false
    delete this.dataset.state
    delete document.documentElement.dataset.arriving
  }

  #settle = () => {
    const { arriving } = document.documentElement.dataset
    const { state } = this.dataset

    if (state === 'held' || state === 'going' || arriving === '') return

    const leaving = this.getAnimations().some(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName === 'route-out' &&
        animation.playState === 'running',
    )

    if (!leaving) this.#idle()
  }

  #restored = (event: PageTransitionEvent) => {
    if (event.persisted) this.#sweep()
  }
}

customElements.define('route-progress', RouteProgress)
