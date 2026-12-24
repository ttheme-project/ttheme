import { LeadUse } from '@/components/home'
import { PAUSE, PLAY } from '@/components/lead-stage'
import { SEARCH_POPUP } from '@/components/site-search'
import { isCast } from '@/lib/lead-cast'
import { phrase } from '@/lib/phrase'
import { html } from '@/lib/render'
import { inMode, type Theme } from '@/lib/themes'
import { TOUR_EVENT } from '@/lib/tour'
import { LABEL, SHOW_EVENT, type Shown, wearOwn } from '@/lib/wear'
import { announce, fadeFrom, fill, ghostOf, readJson, reducedMotion } from './dom'
import { mode } from './mode'
import { SparkleBurst } from './sparkle-burst'
import type { OpenChange } from './ui/change'
import { choose, onMode, onWear, recall, show } from './wear'

const CYCLE_MS = 5000

const IN_VIEW = 0.25

const FADED = ['[data-lead-window] [data-window-title]', '[data-lead-use] code']

const PICKS = 'input[name="lead-pick"]'

const LEANERS = '[data-lead-field], [data-lead-cast], [data-lead-edge="top"]'

const FIELDS = '[data-lead-world], [data-lead-credits], [data-lead-edge]'

const SWIPE = 56

const SWIPE_SKIP = 'a, button, input, label, pre, [data-slot="command-row"]'

const STIFFNESS = 140

const DAMPING = 2 * Math.sqrt(STIFFNESS)

const REST = 0.0005

const TILT_SPAN = 50

const TILT_SETTLE_S = 1.5

type OrientationSensor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> }

function turned(angle: number, beta: number, gamma: number): [number, number] {
  if (angle === 90) return [beta, -gamma]

  if (angle === 180) return [-gamma, -beta]

  if (angle === 270) return [-beta, gamma]

  return [gamma, beta]
}

function wake(sticker: HTMLImageElement) {
  const { src, srcset } = sticker.dataset

  if (!src || !srcset) return
  delete sticker.dataset.src
  delete sticker.dataset.srcset
  sticker.srcset = srcset
  sticker.src = src
}

type Cycle = { stage: 'off' } | { stage: 'held'; frozen: Animation | null } | { stage: 'running'; run: Animation }

type Search = { before: string | null; chose: boolean }

class LeadShowcase extends HTMLElement {
  #leads: Theme[] = []
  #worn: Theme | null = null
  #coming: Theme | null = null
  #looking: string | null = null
  #search: Search | null = null
  #cycle: Cycle = { stage: 'off' }
  #holds = new Set<string>()
  #view: IntersectionObserver | null = null
  #pointer: [number, number] = [0, 0]
  #leaners: readonly HTMLElement[] = []
  #leaning: [number, number] = [0, 0]
  #speed: [number, number] = [0, 0]
  #tick = 0
  #touch: [number, number] | null = null
  #level: [number, number] | null = null
  #levelAngle = 0
  #tilted = 0
  #frame = 0
  #off = () => {}
  #offMode = () => {}

  #click = (event: MouseEvent) => {
    if ((event.target as Element).closest('[data-lead-play]')) return this.#toggle()
    const step = (event.target as Element).closest<HTMLElement>('[data-lead-step]')

    if (step) return this.#turn(Number(step.dataset.leadStep))
    const input = (event.target as Element).closest<HTMLInputElement>(PICKS)

    if (!input) return
    const theme = this.#leads.find((lead) => lead.name === input.value)

    if (!theme) return
    choose(theme)
    announce(phrase`wearing ${theme.name}`)
  }

  #toggle() {
    if (this.#cycle.stage === 'off') {
      this.#holds.delete('paused')
      this.#cycle = { stage: 'held', frozen: null }
      this.#schedule()
    } else this.#hold('paused', !this.#holds.has('paused'))
    this.#mark()
  }

  #mark() {
    const on = this.#cycle.stage !== 'off' && !this.#holds.has('paused')

    this.#stepper?.toggleAttribute('data-playing', on)
    this.querySelector('[data-lead-play]')?.setAttribute('aria-label', on ? PAUSE : PLAY)
  }

  get #heading(): Theme | null {
    return this.#coming ?? this.#worn
  }

  #after(theme: Theme | null): Theme {
    const at = this.#leads.findIndex((lead) => lead.name === theme?.name)

    return this.#leads[(at + 1) % this.#leads.length] as Theme
  }

  #turn(by: number) {
    const count = this.#leads.length
    const from = this.#leads.findIndex((lead) => lead.name === this.#heading?.name)
    const theme = this.#leads[from < 0 ? (by > 0 ? 0 : count - 1) : (from + by + count) % count]

    if (count < 2 || !theme) return
    choose(theme)
    announce(phrase`wearing ${theme.name}`)
  }

  #zoom = () => {
    this.#hero?.toggleAttribute('data-zoomed', (window.visualViewport?.scale ?? 1) > 1)
  }

  #down = (event: PointerEvent) => {
    const skipped = (event.target as Element).closest(SWIPE_SKIP) || this.#hero?.hasAttribute('data-zoomed')

    this.#touch = event.pointerType === 'touch' && event.isPrimary && !skipped ? [event.clientX, event.clientY] : null
  }

  #up = (event: PointerEvent) => {
    const start = this.#touch

    this.#touch = null

    if (!start) return
    const across = event.clientX - start[0]
    const down = event.clientY - start[1]

    if (Math.abs(across) >= SWIPE && Math.abs(across) > Math.abs(down) * 1.5) this.#turn(across < 0 ? 1 : -1)
  }

  #drop = () => {
    this.#touch = null
  }

  #hidden = () => this.#hold('hidden', document.hidden)

  #toured = (event: Event) => {
    this.#hold('tour', (event as CustomEvent<boolean>).detail)
    this.#shutCredits()
  }

  #searched = (event: Event) => {
    const { open } = (event as CustomEvent<OpenChange>).detail

    if ((event.target as Element).id !== SEARCH_POPUP || (open && event.defaultPrevented)) return
    const was = this.#search
    this.#search = open ? { before: this.#looking, chose: false } : null
    this.#hold('search', open)

    if (!open && was && !was.chose) this.#look(was.before)
  }

  #shown = (event: Event) => {
    if (!this.#search) return
    const label = (event as CustomEvent<Shown>).detail.vars.find(([name]) => name === LABEL)?.[1]

    this.#look(this.#leads.find((lead) => JSON.stringify(lead.name) === label)?.name ?? null)
  }

  #enter = () => {
    this.#hold('pointer', true)
    this.#wakeAll()
  }

  #leave = () => this.#hold('pointer', false)

  #wakeAll = () => {
    for (const sticker of this.#stickers) wake(sticker)
  }

  #creditEnter = () => this.#hold('credit', true)

  #creditLeave = () => this.#hold('credit', false)

  #focus = (event: FocusEvent) => {
    const target = event.target as Element

    if (target.matches(':focus-visible') && !target.closest('[data-lead-play]')) this.#rest()
  }

  #point = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || this.#holds.has('away')) return
    this.#pointer = [event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5]
    this.#follow()
  }

  #tilt = (event: DeviceOrientationEvent) => {
    if (event.beta === null || event.gamma === null || this.#holds.has('away')) return
    const angle = screen.orientation.angle
    const now = turned(angle, event.beta, event.gamma)
    const level = angle === this.#levelAngle ? (this.#level ?? now) : now
    const keep = Math.exp(-Math.max(event.timeStamp - this.#tilted, 0) / 1000 / TILT_SETTLE_S)
    const lean = (axis: 0 | 1) => Math.min(Math.max((now[axis] - level[axis]) / TILT_SPAN, -0.5), 0.5)

    this.#tilted = event.timeStamp
    this.#levelAngle = angle
    this.#level = [level[0] * keep + now[0] * (1 - keep), level[1] * keep + now[1] * (1 - keep)]
    this.#pointer = [lean(0), lean(1)]
    this.#follow()
  }

  #ask = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') return
    this.#hero?.removeEventListener('pointerup', this.#ask)
    this.#sense(true)
  }

  #sense(prompt: boolean) {
    if (!('DeviceOrientationEvent' in window)) return
    const sensor: OrientationSensor = DeviceOrientationEvent

    if (!sensor.requestPermission) return window.addEventListener('deviceorientation', this.#tilt)
    sensor
      .requestPermission()
      .then((state) => {
        if (state === 'granted' && this.isConnected) window.addEventListener('deviceorientation', this.#tilt)
      })
      .catch(() => {
        if (!prompt && this.isConnected) this.#hero?.addEventListener('pointerup', this.#ask)
      })
  }

  #unpoint = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    this.#pointer = [0, 0]
    this.#follow()
  }

  #step = (now: number) => {
    const dt = Math.min(Math.max(now - this.#tick, 0) / 1000, 1 / 30)
    this.#tick = now
    let settled = true

    for (const axis of [0, 1] as const) {
      const pull = STIFFNESS * (this.#pointer[axis] - this.#leaning[axis]) - DAMPING * this.#speed[axis]
      this.#speed[axis] += pull * dt
      this.#leaning[axis] += this.#speed[axis] * dt

      if (Math.abs(this.#pointer[axis] - this.#leaning[axis]) > REST || Math.abs(this.#speed[axis]) > REST * 10) {
        settled = false
      }
    }

    if (settled) {
      this.#leaning = [...this.#pointer]
      this.#speed = [0, 0]
      this.#frame = 0
    } else {
      this.#frame = requestAnimationFrame(this.#step)
    }

    this.#lean(this.#leaning)
  }

  #follow() {
    if (this.#frame) return
    this.#tick = performance.now()
    this.#frame = requestAnimationFrame(this.#step)
  }

  #wiped = (event: AnimationEvent) => {
    const solid = this.#solid

    if (!solid || event.target !== solid || event.animationName !== `lead-turn-${solid.dataset.turn}`) return
    delete solid.dataset.turn

    for (const field of this.#fields) {
      field.style.removeProperty('--lead-was')
      field.style.removeProperty('--lead-field')
    }
  }

  get #hero(): HTMLElement | null {
    return this.querySelector('[data-lead-hero]')
  }

  get #stepper(): HTMLElement | null {
    return this.querySelector('[data-lead-stepper]')
  }

  get #window(): HTMLElement | null {
    return this.querySelector('[data-lead-window]')
  }

  get #ring(): SVGElement | null {
    return this.querySelector('[data-lead-ring]')
  }

  get #fields(): NodeListOf<HTMLElement> {
    return this.querySelectorAll(FIELDS)
  }

  get #terminals(): HTMLElement | null {
    return this.querySelector('[data-lead-terminals]')
  }

  get #solid(): HTMLElement | null {
    return this.querySelector('[data-lead-solid]')
  }

  get #stickers(): HTMLImageElement[] {
    return [...this.querySelectorAll<HTMLImageElement>('[data-lead-sticker]')]
  }

  get #credits(): HTMLElement | null {
    return this.querySelector('[data-lead-credits]')
  }

  connectedCallback() {
    this.#leads = readJson<Theme[]>(this, 'script[data-cast]')
    this.#worn = this.#leads[0] ?? null
    this.#looking = this.#worn?.name ?? null
    this.#leaners = [...this.querySelectorAll<HTMLElement>(LEANERS)]
    this.addEventListener('click', this.#click)
    this.addEventListener(TOUR_EVENT, this.#toured)
    document.addEventListener('openchange', this.#searched)
    document.addEventListener(SHOW_EVENT, this.#shown)
    this.#solid?.addEventListener('animationend', this.#wiped)
    this.#solid?.addEventListener('animationcancel', this.#wiped)
    this.#off = onWear((theme) => this.#pick(theme))
    this.#offMode = onMode(() => this.#remode())
    const recalled = recall()
    const stored = recalled && isCast(recalled.name) ? recalled : null

    if (stored && stored.name !== this.#worn?.name) this.#draw(stored, true)
    delete document.documentElement.dataset.picked
    const hero = this.#hero

    hero?.addEventListener('pointerdown', this.#down)
    hero?.addEventListener('pointerup', this.#up)
    hero?.addEventListener('pointercancel', this.#drop)
    window.visualViewport?.addEventListener('resize', this.#zoom)
    this.#zoom()

    if (hero) {
      this.#view = new IntersectionObserver(
        (entries) => this.#away((entries.at(-1)?.intersectionRatio ?? 0) < IN_VIEW),
        {
          threshold: IN_VIEW,
        },
      )
      this.#view.observe(hero)
    }

    this.#mark()

    if (!reducedMotion()) {
      this.addEventListener('pointermove', this.#point)
      this.addEventListener('pointerleave', this.#unpoint)

      if (matchMedia('(pointer: coarse)').matches) this.#sense(false)
    }

    document.addEventListener('visibilitychange', this.#hidden)
    this.#window?.addEventListener('pointerenter', this.#enter)
    this.#window?.addEventListener('pointerleave', this.#leave)
    this.#stepper?.addEventListener('pointerenter', this.#wakeAll)
    this.#hero?.addEventListener('focusin', this.#focus)
    this.#credits?.addEventListener('pointerenter', this.#creditEnter)
    this.#credits?.addEventListener('pointerleave', this.#creditLeave)
    this.#credits?.addEventListener('focusin', this.#focus)
    this.#hidden()

    if (this.#leads.length < 2) return
    this.#cycle = { stage: 'held', frozen: null }
    this.#schedule()
    this.#mark()
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#click)
    this.removeEventListener(TOUR_EVENT, this.#toured)
    document.removeEventListener('openchange', this.#searched)
    document.removeEventListener(SHOW_EVENT, this.#shown)
    this.removeEventListener('pointermove', this.#point)
    this.removeEventListener('pointerleave', this.#unpoint)
    window.removeEventListener('deviceorientation', this.#tilt)
    this.#hero?.removeEventListener('pointerup', this.#ask)
    this.#solid?.removeEventListener('animationend', this.#wiped)
    this.#solid?.removeEventListener('animationcancel', this.#wiped)
    this.#off()
    this.#offMode()
    this.#clock()?.cancel()
    this.#cycle = { stage: 'off' }
    this.#view?.disconnect()
    this.#view = null
    cancelAnimationFrame(this.#frame)
    this.#frame = 0
    document.removeEventListener('visibilitychange', this.#hidden)
    this.#window?.removeEventListener('pointerenter', this.#enter)
    this.#window?.removeEventListener('pointerleave', this.#leave)
    this.#stepper?.removeEventListener('pointerenter', this.#wakeAll)
    this.#hero?.removeEventListener('pointerdown', this.#down)
    this.#hero?.removeEventListener('pointerup', this.#up)
    this.#hero?.removeEventListener('pointercancel', this.#drop)
    window.visualViewport?.removeEventListener('resize', this.#zoom)
    this.#hero?.removeEventListener('focusin', this.#focus)
    this.#credits?.removeEventListener('pointerenter', this.#creditEnter)
    this.#credits?.removeEventListener('pointerleave', this.#creditLeave)
    this.#credits?.removeEventListener('focusin', this.#focus)
  }

  #lean([x, y]: [number, number]) {
    for (const part of this.#leaners) {
      part.style.setProperty('--px', x.toFixed(4))
      part.style.setProperty('--py', y.toFixed(4))
    }
  }

  #clock(): Animation | null {
    const cycle = this.#cycle

    return cycle.stage === 'running' ? cycle.run : cycle.stage === 'held' ? cycle.frozen : null
  }

  #freeze() {
    this.#clock()?.pause()
  }

  #rest() {
    if (this.#cycle.stage === 'off') return
    this.#clock()?.cancel()
    this.#cycle = { stage: 'off' }
    this.#holds.delete('paused')
    this.#mark()
  }

  #hold(reason: string, on: boolean) {
    if (on === this.#holds.has(reason)) return

    if (on) this.#holds.add(reason)
    else this.#holds.delete(reason)
    this.#schedule()
  }

  #away(away: boolean) {
    this.#hold('away', away)
    this.#shutCredits()
  }

  #shutCredits() {
    if (this.#credits) this.#credits.inert = this.#holds.has('away') || this.#holds.has('tour')
  }

  #credit(name: string | null) {
    for (const row of this.querySelectorAll<HTMLElement>('[data-lead-credit]')) {
      row.dataset.on = String(row.dataset.leadCredit === name)
    }
  }

  #schedule() {
    const cycle = this.#cycle

    if (cycle.stage === 'off') return
    const ring = this.#ring

    if (this.#holds.size > 0 || !ring) {
      this.#freeze()
      this.#cycle = { stage: 'held', frozen: this.#clock() }

      return
    }

    if (cycle.stage === 'held' && cycle.frozen) {
      cycle.frozen.play()
      this.#cycle = { stage: 'running', run: cycle.frozen }

      return
    }

    this.#clock()?.cancel()
    const coming = this.#after(this.#heading)
    const sticker = this.#stickers.find((one) => one.dataset.leadSticker === coming.name)

    if (sticker) wake(sticker)

    const run = ring.animate({ strokeDashoffset: [100, 0] }, { duration: CYCLE_MS, easing: 'linear', fill: 'forwards' })

    this.#cycle = { stage: 'running', run }
    run.finished.then(
      () => {
        if (this.#clock() !== run) return
        this.#advance()
        this.#schedule()
      },
      () => {},
    )
  }

  #advance() {
    const next = this.#after(this.#heading)

    this.#coming = next
    this.#draw(next)
  }

  #remode() {
    const theme = this.#worn ?? recall()

    if (theme) show(theme)
  }

  #pick(theme: Theme) {
    if (this.#search) this.#search.chose = true
    this.#rest()

    if (theme.name === this.#worn?.name) {
      this.#coming = null

      return
    }

    this.#coming = theme
    this.#draw(theme)
  }

  #wipe(from: Theme, to: Theme) {
    const solid = this.#solid

    if (!solid || reducedMotion()) return
    const shade = mode()

    for (const field of this.#fields) {
      field.style.setProperty('--lead-was', inMode(from, shade).cursor)
      field.style.setProperty('--lead-field', inMode(to, shade).cursor)
    }

    solid.dataset.turn = solid.dataset.turn === 'a' ? 'b' : 'a'
  }

  #dress(theme: Theme, still: boolean) {
    if (still) {
      for (const sticker of this.#stickers) sticker.dataset.on = 'false'
      this.#credit(null)
    }

    this.#look(theme.name)
  }

  #look(name: string | null) {
    for (const input of this.querySelectorAll<HTMLInputElement>(PICKS)) input.checked = input.value === name

    const stickers = this.#stickers
    const shown = stickers.find((sticker) => sticker.dataset.leadSticker === name)
    this.#looking = name

    const on = () => {
      if (this.#looking !== name) return

      for (const sticker of stickers) sticker.dataset.on = String(sticker === shown)

      const ink = shown?.style.getPropertyValue('--ink-left')

      if (ink) this.#terminals?.style.setProperty('--ink-left', ink)
      else this.#terminals?.style.removeProperty('--ink-left')
      this.#credit(shown ? name : null)
    }

    if (shown) {
      wake(shown)
      shown.decode().then(on, on)
    } else on()
  }

  #draw(theme: Theme, still = false) {
    const before = this.#worn

    this.#worn = theme

    if (this.#coming?.name === theme.name) this.#coming = null

    const ghosts = before && !still && !reducedMotion() ? this.#ghosts(before) : null

    show(theme)

    if (before && !still) this.#wipe(before, theme)
    this.#dress(theme, still)
    const name = this.querySelector('[data-lead-name] > span')

    if (name) name.textContent = theme.name
    const sparkles = this.querySelector('sparkle-burst')

    if (!still && sparkles instanceof SparkleBurst) sparkles.burst()
    fill(this.querySelector('[data-lead-use]'), html(<LeadUse theme={theme} />))

    for (const [selector, ghost] of ghosts ?? []) {
      const next = this.querySelector<HTMLElement>(selector)

      if (next) fadeFrom(ghost, next)
    }
  }

  #ghosts(theme: Theme): [string, HTMLElement][] {
    for (const ghost of this.querySelectorAll('[data-ghost]')) ghost.remove()

    return FADED.flatMap((selector) => {
      const node = this.querySelector<HTMLElement>(selector)

      if (!node) return []
      const ghost = ghostOf(node)
      const { left = 0 } = node.offsetParent?.getBoundingClientRect() ?? {}

      ghost.style.left = `${node.getBoundingClientRect().left - left}px`
      ghost.style.width = getComputedStyle(node).width

      for (const [name, value] of wearOwn(theme)) ghost.style.setProperty(name, value)

      return [[selector, ghost]]
    })
  }
}

customElements.define('lead-showcase', LeadShowcase)
