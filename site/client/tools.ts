import { LABEL, SHOW_EVENT, type Shown } from '@/lib/wear'
import { BRIM, STUB } from './dock'
import { reducedMotion } from './dom'
import { slot } from './settling'

const STRETCH: KeyframeEffectOptions = { duration: 240, easing: 'cubic-bezier(0.4, 0.1, 0.2, 1)' }

const SWEEP: KeyframeEffectOptions = { duration: 460, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }

const LOOK = ['--bg', '--cu', LABEL]

interface Widths {
  open: boolean
  all: number
  worn: number
  lean: number
}

let was: Widths | null = null

let moves: Animation[] = []

function part(selector: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tools] ${selector}`)
}

function widthsOf(): Widths {
  const tools = document.querySelector('[data-tools]')?.getBoundingClientRect()
  const worn = part('[data-tool="worn"]')?.getBoundingClientRect()

  return {
    open: part('[data-search-box][data-expanded]') !== null,
    all: tools?.width ?? 0,
    worn: worn ? worn.width - worn.height : 0,
    lean: worn?.height ?? 0,
  }
}

function widen(element: Element | null, from: number, to: number) {
  if (!element || Math.abs(from - to) < 0.5) return
  const frame = (width: number) => ({ width: `${width}px`, flexGrow: 0, flexShrink: 0 })

  moves.push(element.animate([frame(from), frame(to)], STRETCH))
}

function fill(from: number, to: number) {
  const wedge = document.querySelector('[data-dock-wedge]')

  const corner = (foot: number) => {
    const reach = Math.max(0, foot - STUB + BRIM)

    return `polygon(0 0, ${reach}px 0, 0 ${reach}px)`
  }

  if (wedge) moves.push(wedge.animate({ clipPath: [corner(from), corner(to)] }, STRETCH))
}

function settle(tools: HTMLElement | null) {
  const mine = moves

  tools?.toggleAttribute('data-moving', mine.length > 0)
  Promise.all(mine.map((one) => one.finished)).then(
    () => {
      if (moves === mine) tools?.removeAttribute('data-moving')
    },
    () => {},
  )
}

function move() {
  const from = was
  const tools = document.querySelector<HTMLElement>('[data-tools]')
  was = null

  for (const one of moves) one.cancel()
  moves = []

  if (!from || reducedMotion()) return
  const to = widthsOf()

  widen(part('[data-tool="worn"]'), from.worn + to.lean, to.worn + to.lean)

  if (from.open !== to.open) {
    widen(tools, from.all, to.all)
    fill(from.worn, to.worn)
  }

  const field = to.open && !from.open ? part('[data-search-field]') : null

  const seen = Math.abs(from.all - to.all) < 1 ? 1 : 0

  if (field)
    moves.push(field.animate({ translate: [`${from.worn - to.worn}px 0`, '0 0'], opacity: [seen, 1] }, STRETCH))
  settle(tools)
}

export function stretch() {
  if (was) return
  was = widthsOf()
  queueMicrotask(move)
}

function pin(face: HTMLElement, look: Map<string, string>) {
  for (const [name, value] of look) face.style.setProperty(name, value)
}

function sweep(event: Event) {
  const { vars, instant } = (event as CustomEvent<Shown>).detail
  const face = part('[data-face]')

  if (!face || instant || reducedMotion()) return
  const goal = new Map(vars)

  const old = new Map(LOOK.map((name) => [name, face.style.getPropertyValue(name) || slot(name)]))

  if (old.get(LABEL) === goal.get(LABEL)) {
    face.removeAttribute('style')

    return
  }

  stretch()
  const past = face.cloneNode(true) as HTMLElement
  const lean = face.offsetHeight
  const edge = (at: string, foot: string) => `polygon(${at} 0, 200vw 0, 200vw 100%, ${foot} 100%)`

  past.dataset.past = ''
  past.setAttribute('aria-hidden', 'true')
  pin(past, old)
  face.after(past)
  pin(face, new Map(['--bg', '--cu'].map((name) => [name, goal.get(name) ?? ''])))
  past
    .animate({ clipPath: [edge('0%', `calc(0% - ${lean}px)`), edge(`calc(100% + ${lean}px)`, '100%')] }, SWEEP)
    .finished.catch(() => {})
    .then(() => {
      past.remove()

      if (!part('[data-face][data-past]')) face.removeAttribute('style')
    })
}

document.addEventListener(SHOW_EVENT, sweep)
