import { reducedMotion } from './dom'

const SPAN = 200

const LINGER = 60

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

const CUTS = ['--cut-from', '--cut-to', '--cut'] as const

const EVENTS = ['pointerover', 'pointerout', 'focusin', 'focusout'] as const

type Cuts = Record<(typeof CUTS)[number], string>

class NavNotch extends HTMLElement {
  #at: HTMLElement | null = null
  #move: Animation | null = null
  #queued = 0
  #sizes: ResizeObserver | null = null
  #opened = new MutationObserver(() => this.#queue())

  #queue = () => {
    this.#queued ||= requestAnimationFrame(() => {
      this.#queued = 0
      this.#check()
    })
  }

  #arrived = (event: AnimationEvent) => {
    if (event.target !== this || event.animationName !== 'nav-from') return
    this.removeAttribute('data-from')
    this.#place(this.#at)
  }

  connectedCallback() {
    if (this.getAnimations().length === 0) this.removeAttribute('data-from')
    this.#at = this.#target()
    this.#place(this.#at)
    this.addEventListener('animationend', this.#arrived)

    for (const type of EVENTS) this.addEventListener(type, this.#queue)
    this.#opened.observe(this, { subtree: true, attributes: true, attributeFilter: ['data-popup-open'] })
    this.#sizes = new ResizeObserver(() => {
      this.#at = this.#target()
      this.#place(this.#at)
    })

    for (const part of this.querySelectorAll('[data-wordmark], [data-nav-label]')) this.#sizes.observe(part)
  }

  disconnectedCallback() {
    this.removeEventListener('animationend', this.#arrived)

    for (const type of EVENTS) this.removeEventListener(type, this.#queue)
    this.#opened.disconnect()
    this.#sizes?.disconnect()
    cancelAnimationFrame(this.#queued)
    this.#queued = 0
  }

  #target(): HTMLElement | null {
    const item =
      this.querySelector('[data-menu-item]:has(> [data-popup-open])') ??
      this.querySelector('[data-menu-item]:has(> :focus-visible)') ??
      (matchMedia('(hover: hover)').matches ? this.querySelector('[data-menu-item]:hover') : null) ??
      this.querySelector('[data-menu-item]:has(> [aria-current="page"])')

    const label = item?.querySelector<HTMLElement>('[data-nav-label]') ?? null

    return label?.getClientRects().length ? label : null
  }

  #check() {
    const to = this.#target()

    if (to === this.#at) return
    const from = this.#at
    const was = this.#cuts()
    this.#at = to
    this.removeAttribute('data-from')
    this.#move?.cancel()
    this.#place(to)

    if (reducedMotion()) return
    const resting = to === null || to.closest('a')?.getAttribute('aria-current') === 'page'
    this.#move = this.animate([was, this.#cuts()], {
      duration: SPAN,
      delay: from === null || resting ? LINGER : 0,
      easing: EASE,
      fill: 'backwards',
    })
  }

  #cuts(): Cuts {
    const style = getComputedStyle(this)

    return Object.fromEntries(CUTS.map((name) => [name, style.getPropertyValue(name)])) as Cuts
  }

  #place(label: HTMLElement | null) {
    this.dataset.at = label?.closest('a')?.getAttribute('href') ?? ''
    this.toggleAttribute('data-rest', label === null && !this.hasAttribute('data-from'))
    this.toggleAttribute('data-live', true)

    if (!label) {
      for (const name of CUTS) this.style.removeProperty(name)

      return
    }

    const start = this.getBoundingClientRect().left
    const { left, right } = label.getBoundingClientRect()

    this.style.setProperty('--cut-from', `${left - start}px`)
    this.style.setProperty('--cut-to', `${right - start}px`)
    this.style.setProperty('--cut', '1')
  }
}

customElements.define('nav-notch', NavNotch)
