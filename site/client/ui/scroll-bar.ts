import { LEAST_AREA, LEAST_PAGE } from '@/lib/scroll'
import { reducedMotion } from '../dom'

const REST = 700

const HUSH = 400

const CHASE = 14

const REACH = 26

const PICK = 6

const SLIP = 3

const THICK = 2

interface Tick {
  at: number
  on: number
  text: string
  tone: string
}

function clamp(value: number, most: number): number {
  return Math.min(most, Math.max(0, value))
}

class ScrollBar extends HTMLElement {
  static #waiting = new Set<ScrollBar>()

  static #flush() {
    const bars = [...ScrollBar.#waiting]
    ScrollBar.#waiting.clear()

    for (const bar of bars) bar.#look()

    for (const bar of bars) bar.#draw()
  }

  #view: HTMLElement | null = null
  #sizes: ResizeObserver | undefined
  #kids: MutationObserver | undefined
  #since = 0
  #track = 0
  #size = 0
  #room = 0
  #pos = 0
  #lag = 0
  #part = 0
  #total = 0
  #resting = 0
  #chasing = 0
  #last = 0
  #held = false
  #ticks: Tick[] = []
  #drawn = ''

  connectedCallback() {
    const view = this.#page ? document.documentElement : this.parentElement?.firstElementChild

    if (!(view instanceof HTMLElement) || view === this) return
    this.#view = view
    this.#since = performance.now()
    this.#sizes = new ResizeObserver(this.#measure)
    this.#sizes.observe(this)
    this.#sizes.observe(this.#page ? document.body : view)

    if (!this.#page) {
      this.#watch()
      this.#kids = new MutationObserver(() => {
        this.#watch()
        this.#measure()
      })
      this.#kids.observe(view, { childList: true })
      this.addEventListener('wheel', this.#wheel)
    }

    this.#scroller.addEventListener('scroll', this.#moved, { passive: true })
    document.fonts.addEventListener('loadingdone', this.#measure)
    this.addEventListener('pointerdown', this.#press)
    this.addEventListener('mousedown', this.#keep)

    if (this.#marked) {
      this.addEventListener('pointermove', this.#point)
      this.addEventListener('pointerleave', this.#leave)
    }

    this.#measure()
  }

  disconnectedCallback() {
    this.#sizes?.disconnect()
    this.#kids?.disconnect()

    if (this.#view) {
      this.#scroller.removeEventListener('scroll', this.#moved)
      this.#view.style.scrollSnapType = ''
    }

    document.fonts.removeEventListener('loadingdone', this.#measure)
    this.removeEventListener('wheel', this.#wheel)
    this.removeEventListener('pointerdown', this.#press)
    this.removeEventListener('mousedown', this.#keep)
    this.removeEventListener('pointermove', this.#point)
    this.removeEventListener('pointerleave', this.#leave)
    window.clearTimeout(this.#resting)
    cancelAnimationFrame(this.#chasing)
    this.#chasing = 0
    this.#held = false
    this.#view = null

    for (const name of ['data-held', 'data-near', 'data-scrolling']) this.removeAttribute(name)
  }

  get #page(): boolean {
    return this.hasAttribute('data-page')
  }

  get #marked(): boolean {
    return this.hasAttribute('data-marked')
  }

  get #upright(): boolean {
    return this.dataset.orientation !== 'horizontal'
  }

  get #scroller(): EventTarget {
    return this.#page ? document : (this.#view as HTMLElement)
  }

  get #offset(): number {
    return (this.#upright ? this.#view?.scrollTop : this.#view?.scrollLeft) ?? 0
  }

  #watch() {
    for (const child of this.#view?.children ?? []) this.#sizes?.observe(child)
  }

  #along(event: PointerEvent): number {
    const box = this.getBoundingClientRect()

    return this.#upright ? event.clientY - box.top : event.clientX - box.left
  }

  #measure = () => {
    ScrollBar.#waiting.add(this)

    if (ScrollBar.#waiting.size === 1) queueMicrotask(() => ScrollBar.#flush())
  }

  #look() {
    const view = this.#view

    if (!view) return
    const upright = this.#upright
    const seen = upright ? view.clientHeight : view.clientWidth
    const least = this.#page ? LEAST_PAGE : LEAST_AREA

    this.#track = upright ? this.clientHeight : this.clientWidth
    this.#total = upright ? view.scrollHeight : view.scrollWidth
    this.#room = Math.max(0, this.#total - seen)
    this.#size = Math.max(least, Math.round((this.#track * seen) / Math.max(1, this.#total)))
    const before = this.#pos

    this.#find()
    this.#lag += this.#pos - before

    if (this.#marked) this.#ticks = this.#listed()
  }

  #draw() {
    this.toggleAttribute('data-on', this.#track > 0 && this.#room > 1)
    this.style.setProperty('--track', `${this.#track}px`)
    this.style.setProperty('--size', `${this.#size}px`)
    this.#place()

    if (this.#marked) this.#mark()
  }

  #find() {
    this.#part = this.#room > 0 ? clamp(this.#offset / this.#room, 1) : 0
    this.#pos = Math.max(0, this.#track - this.#size) * this.#part
  }

  #place() {
    if (this.#chasing === 0 && !this.hasAttribute('data-scrolling')) this.#lag = this.#pos
    this.style.setProperty('--pos', `${this.#pos}px`)
    this.style.setProperty('--lag', `${this.#lag}px`)

    if (this.#held && this.#marked) this.#read()
  }

  #moved = () => {
    const calm = performance.now() - this.#since < HUSH

    this.#find()

    if (!calm) this.toggleAttribute('data-scrolling', true)
    window.clearTimeout(this.#resting)
    this.#resting = window.setTimeout(this.#rest, REST)
    this.#place()

    if (calm || reducedMotion() || this.#chasing !== 0 || Math.abs(this.#pos - this.#lag) < 1) return
    this.#last = performance.now()
    this.#chasing = requestAnimationFrame(this.#chase)
  }

  #rest = () => {
    this.removeAttribute('data-scrolling')
    this.#settle()
  }

  #chase = (now: number) => {
    const passed = clamp((now - this.#last) / 1000, 0.05)
    const ahead = this.#upright ? ['bottom', 'top'] : ['right', 'left']

    this.#last = now
    this.#lag += (this.#pos - this.#lag) * (1 - Math.exp(-passed * CHASE))

    if (Math.abs(this.#pos - this.#lag) < 0.5) this.#lag = this.#pos
    this.style.setProperty('--lag', `${this.#lag}px`)
    this.style.setProperty('--ahead', (this.#lag <= this.#pos ? ahead[0] : ahead[1]) as string)
    this.#chasing = this.#lag === this.#pos ? 0 : requestAnimationFrame(this.#chase)
  }

  #tell(text: string, at: number) {
    const name = this.querySelector('[data-slot="scroll-name"]')

    if (name && name.textContent !== text) name.textContent = text
    this.style.setProperty('--at', `${at}px`)
  }

  #read() {
    const from = this.#part * this.#room
    const here = this.#ticks.findLast((tick) => tick.at <= from + REACH) ?? this.#ticks[0]

    this.#tell(here?.text ?? '', this.#pos + this.#size / 2)
  }

  #scroll(to: number, behavior: ScrollBehavior) {
    this.#view?.scrollTo(this.#upright ? { top: to, behavior } : { left: to, behavior })
  }

  #settle() {
    const view = this.#view

    if (!view?.style.scrollSnapType || this.#held) return
    const from = this.#offset

    view.style.scrollSnapType = ''
    const to = this.#offset

    if (Math.abs(to - from) < 1 || reducedMotion()) return
    view.style.scrollSnapType = 'none'
    this.#scroll(from, 'instant')
    this.#scroll(to, 'smooth')
  }

  #wheel = (event: WheelEvent) => {
    const view = this.#view
    const by = this.#upright ? event.deltaY : event.deltaX

    if (!view || event.ctrlKey || by === 0) return
    const from = this.#offset

    view.style.scrollSnapType = 'none'
    this.#scroll(from + by, 'instant')

    if (this.#offset !== from || getComputedStyle(view).overscrollBehavior !== 'auto') event.preventDefault()
  }

  #keep = (event: MouseEvent) => event.preventDefault()

  #press = (event: PointerEvent) => {
    const view = this.#view

    if (event.button !== 0 || !view || !this.hasAttribute('data-on')) return
    const from = this.#along(event)
    const inside = from >= this.#pos && from <= this.#pos + this.#size
    const grip = inside ? from - this.#pos : this.#size / 2
    const tick = this.#nearest(from, PICK)
    let slid = false

    const drag = (one: PointerEvent) => {
      const at = this.#along(one)

      if (Math.abs(at - from) > SLIP) slid = true

      if (tick && !slid) return
      this.#scroll(clamp((at - grip) / Math.max(1, this.#track - this.#size), 1) * this.#room, 'instant')
    }

    const drop = () => {
      this.#held = false
      this.removeAttribute('data-held')
      this.removeEventListener('pointermove', drag)
      this.#settle()

      if (tick && !slid) this.#jump(tick)
    }

    this.#held = true
    this.toggleAttribute('data-held', true)
    this.removeAttribute('data-near')
    view.style.scrollSnapType = 'none'
    this.setPointerCapture(event.pointerId)
    this.addEventListener('pointermove', drag)
    this.addEventListener('lostpointercapture', drop, { once: true })

    if (!inside && !tick) drag(event)

    if (this.#marked) this.#read()
  }

  #jump(tick: Tick) {
    const view = this.#view

    if (!view) return
    const style = getComputedStyle(view)
    const lead = Number.parseFloat(this.#upright ? style.paddingTop : style.paddingLeft) || 0

    this.#scroll(Math.max(0, tick.at - lead), reducedMotion() ? 'instant' : 'smooth')
  }

  #nearest(at: number, reach: number): Tick | undefined {
    let found: Tick | undefined
    let gap = reach

    for (const tick of this.#ticks) {
      const far = Math.abs(tick.on - at)

      if (far >= gap) continue
      gap = far
      found = tick
    }

    return found
  }

  #point = (event: PointerEvent) => {
    if (this.#held) return
    const tick = this.#nearest(this.#along(event), REACH)

    this.toggleAttribute('data-near', tick !== undefined)

    if (tick) this.#tell(tick.text, tick.on)
  }

  #leave = () => {
    if (!this.#held) this.removeAttribute('data-near')
  }

  #listed(): Tick[] {
    const view = this.#view

    if (!view) return []
    const upright = this.#upright
    const box = view.getBoundingClientRect()
    const unscaled = upright ? view.offsetHeight / (box.height || 1) : view.offsetWidth / (box.width || 1)

    return [...view.querySelectorAll<HTMLElement>('[data-tick]')].flatMap((section) => {
      if (section.getClientRects().length === 0) return []
      const spot = section.getBoundingClientRect()

      const at = upright
        ? (spot.top - box.top) * unscaled + view.scrollTop
        : (spot.left - box.left) * unscaled + view.scrollLeft

      return [
        {
          at,
          on: Math.round((at / Math.max(1, this.#total)) * this.#track),
          text: section.dataset.tick ?? '',
          tone: section.style.getPropertyValue('--tick'),
        },
      ]
    })
  }

  #mark() {
    const row = this.querySelector<HTMLElement>('[data-slot="scroll-ticks"]')
    const drawn = this.#ticks.map(({ on, tone }) => `${on}${tone}`).join()

    if (!row || drawn === this.#drawn) return
    this.#drawn = drawn
    row.style.background = this.#ticks
      .map(({ on, tone }) => {
        const start = `${on - THICK / 2}px`

        return this.#upright
          ? `linear-gradient(${tone} 0 0) 0 ${start} / 100% ${THICK}px no-repeat`
          : `linear-gradient(${tone} 0 0) ${start} 0 / ${THICK}px 100% no-repeat`
      })
      .join(', ')
  }
}

customElements.define('scroll-bar', ScrollBar)
