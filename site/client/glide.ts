import { reducedMotion } from './dom'

type Box = { left: number; right: number; top: number }

const SPAN = 200
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
const NEAR = '200px'
const EDGES = ['left', 'right', 'top']

const lists = document.querySelectorAll<HTMLElement>('[data-glide]')
const last = new WeakMap<HTMLElement, Box>()
const moves = new WeakMap<HTMLElement, Animation>()
let native: boolean | null = null
let queued = 0
let settling = 0

function boxOf(list: HTMLElement): Box {
  const bar = getComputedStyle(list, '::before')

  return { left: Number.parseFloat(bar.left), right: Number.parseFloat(bar.right), top: Number.parseFloat(bar.top) }
}

function waitOf(list: HTMLElement): number {
  const bar = getComputedStyle(list, '::before')
  const at = bar.transitionProperty.split(',').findIndex((name) => name.trim() === 'left')
  const delays = bar.transitionDelay.split(',')
  const delay = delays[Math.max(0, at) % delays.length]?.trim() ?? '0s'

  return Number.parseFloat(delay) * (delay.endsWith('ms') ? 1 : 1000)
}

function placed(box: Box): boolean {
  return Number.isFinite(box.left) && Number.isFinite(box.right) && Number.isFinite(box.top)
}

function same(a: Box, b: Box): boolean {
  return Math.abs(a.left - b.left) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.top - b.top) < 0.5
}

function glidesItself(list: HTMLElement): boolean {
  return list
    .getAnimations({ subtree: true })
    .some((animation) => animation instanceof CSSTransition && EDGES.includes(animation.transitionProperty))
}

function frame(box: Box): Keyframe {
  return { left: `${box.left}px`, right: `${box.right}px`, top: `${box.top}px`, opacity: 1 }
}

function refresh() {
  for (const list of lists) {
    if (moves.has(list)) continue
    const box = boxOf(list)

    if (placed(box)) last.set(list, box)
  }
}

function check() {
  queued = 0

  if (native || reducedMotion()) return

  if (native === null && [...lists].some(glidesItself)) {
    native = true

    return
  }

  for (const list of lists) {
    const running = moves.get(list)
    const from = running ? boxOf(list) : last.get(list)
    running?.cancel()
    moves.delete(list)
    const to = boxOf(list)

    if (!placed(to)) continue
    last.set(list, to)

    if (!from || !placed(from) || same(from, to)) continue
    native = false

    const move = list.animate([frame(from), frame(to)], {
      pseudoElement: '::before',
      duration: SPAN,
      delay: waitOf(list),
      easing: EASE,
      fill: 'backwards',
    })

    moves.set(list, move)
    move.finished.then(
      () => {
        if (moves.get(list) === move) moves.delete(list)
      },
      () => {},
    )
  }
}

function queue() {
  if (native || queued) return
  queued = requestAnimationFrame(check)
}

function settle() {
  if (native || settling) return

  settling = requestAnimationFrame(() => {
    settling = 0
    refresh()
  })
}

const near = new IntersectionObserver(
  (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    near.disconnect()
    settle()
    window.addEventListener('resize', settle, { passive: true })
  },
  { rootMargin: NEAR },
)

for (const list of lists) {
  near.observe(list)

  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout'] as const) list.addEventListener(type, queue)
}
