import { reducedMotion } from './dom'

type Ease = (t: number) => number

const NUMBER = /-?\d*\.?\d+/g
const FLATTEN = 60
const BACK = 260
const CURL = 360
const LIVE = '[data-glide] :focus-visible, nav-notch[data-live]:not([data-rest])'
const HOVER = '[data-glide]:hover'
const EVENTS = ['pointerover', 'pointerout', 'focusin', 'focusout'] as const

function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const along = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3

  return (x) => {
    let low = 0
    let high = 1

    for (let step = 0; step < 24; step++) {
      const mid = (low + high) / 2

      if (along(x1, x2, mid) < x) low = mid
      else high = mid
    }

    return along(y1, y2, (low + high) / 2)
  }
}

const FLAT_EASE = bezier(0.3, 0.7, 0.2, 1)

function springOf(value: string): Ease {
  const stops = /^linear\((.*)\)$/.exec(value.trim())?.[1]?.split(',').map(Number)

  if (!stops || stops.length < 2 || stops.some(Number.isNaN)) return bezier(0.22, 1, 0.36, 1)

  return (t) => {
    const at = t * (stops.length - 1)
    const index = Math.min(stops.length - 2, Math.floor(at))
    const from = stops[index] ?? 0
    const to = stops[index + 1] ?? 1

    return from + (to - from) * (at - index)
  }
}

function valuesOf(path: string): number[] {
  return (path.match(NUMBER) ?? []).map(Number)
}

function drawn(template: string, values: number[]): string {
  let at = 0

  return template.replace(NUMBER, () => String(Math.round((values[at++] ?? 0) * 100) / 100))
}

class MarkMouth extends HTMLElement {
  #scope: Element | null = null
  #path: SVGPathElement | null = null
  #template = ''
  #curl: number[] = []
  #flat: number[] = []
  #shown = 0
  #held = false
  #frame = 0
  #wait = 0
  #queued = 0
  #watch = new MutationObserver(() => this.#queue())

  #queue = () => {
    if (this.#queued) return

    this.#queued = requestAnimationFrame(() => {
      this.#queued = 0
      this.#check()
    })
  }

  connectedCallback() {
    if (CSS.supports('d', 'path("M0 0")')) return
    const scope = this.closest('[data-mouth]')

    if (!scope?.matches('[data-site-header]') && !CSS.supports('anchor-name', '--glide')) return
    const path = scope?.querySelector<SVGPathElement>('[data-mouth-path]')
    const flat = path ? /path\("([^"]*)"\)/.exec(getComputedStyle(path).getPropertyValue('--flat'))?.[1] : undefined

    if (!scope || !path || !flat) return
    const template = path.getAttribute('d') ?? ''
    const curl = valuesOf(template)
    const ends = valuesOf(flat)

    if (curl.length === 0 || curl.length !== ends.length) return
    this.#scope = scope
    this.#path = path
    this.#template = template
    this.#curl = curl
    this.#flat = ends

    for (const type of EVENTS) scope.addEventListener(type, this.#queue)
    this.#watch.observe(scope, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-rest'],
    })
    this.#held = this.#live()

    if (this.#held) this.#draw(1)
  }

  disconnectedCallback() {
    for (const type of EVENTS) this.#scope?.removeEventListener(type, this.#queue)
    this.#watch.disconnect()
    cancelAnimationFrame(this.#frame)
    cancelAnimationFrame(this.#queued)
    window.clearTimeout(this.#wait)
    this.#queued = 0
    this.#scope = null
  }

  #live(): boolean {
    const scope = this.#scope

    if (!scope || reducedMotion()) return false

    return (
      scope.querySelector(LIVE) !== null ||
      (matchMedia('(hover: hover)').matches && scope.querySelector(HOVER) !== null)
    )
  }

  #check() {
    const held = this.#live()

    if (held === this.#held) return
    this.#held = held
    this.#move(held ? 1 : 0)
  }

  #draw(shown: number) {
    this.#shown = shown
    const values = this.#curl.map((from, index) => from + ((this.#flat[index] ?? from) - from) * shown)
    this.#path?.setAttribute('d', shown === 0 ? this.#template : drawn(this.#template, values))
  }

  #move(to: number) {
    cancelAnimationFrame(this.#frame)
    window.clearTimeout(this.#wait)
    const from = this.#shown
    const span = to === 1 ? FLATTEN : CURL

    const ease =
      to === 1 ? FLAT_EASE : springOf(getComputedStyle(document.documentElement).getPropertyValue('--ease-spring'))

    const run = () => {
      const start = performance.now()

      const step = (now: number) => {
        const t = Math.min(1, (now - start) / span)
        this.#draw(t === 1 ? to : from + (to - from) * ease(t))

        if (t < 1) this.#frame = requestAnimationFrame(step)
      }

      this.#frame = requestAnimationFrame(step)
    }

    if (to === 1) run()
    else this.#wait = window.setTimeout(run, BACK)
  }
}

customElements.define('mark-mouth', MarkMouth)
