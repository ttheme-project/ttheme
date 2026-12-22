import { HANDOFF_KEY } from '@/lib/handoff'
import { reducedMotion } from './dom'
import { depart, moveTo } from './page-move'
import { arrive, worn } from './wear'

const PRESS_MS = 1000

let press: { x: number; y: number; at: number } | null = null

function drop(at: number) {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) ?? 'null')

    if (typeof kept === 'object' && kept !== null && (kept as { at?: unknown }).at === at)
      sessionStorage.removeItem(HANDOFF_KEY)
  } catch {}
}

function gutter(): number | null {
  const row = document.querySelector('[data-header-row]')

  return row ? Number.parseFloat(getComputedStyle(row).paddingLeft) : null
}

function barred(): boolean {
  const header = document.querySelector('[data-site-header]')

  return header !== null && Number(getComputedStyle(header).getPropertyValue('--barred')) > 0.5
}

function leave(event: NavigateEvent) {
  const { destination } = event

  if (destination.sameDocument || event.downloadRequest !== null) return

  if (new URL(destination.url).origin !== location.origin) return
  const vars = worn()

  try {
    window.navigation.updateCurrentEntry({ state: { worn: vars } })
  } catch {}

  try {
    if (event.navigationType === 'reload') {
      sessionStorage.removeItem(HANDOFF_KEY)

      return
    }

    const at = Date.now()
    const point = press && performance.now() - press.at < PRESS_MS ? [press.x, press.y] : null
    const light = document.documentElement.style.colorScheme.includes('light')
    sessionStorage.setItem(
      HANDOFF_KEY,
      JSON.stringify({
        to: destination.url,
        at,
        t: event.navigationType,
        v: vars,
        l: light,
        p: point,
        x: gutter(),
        b: barred(),
        g: document.querySelector<HTMLElement>('nav-notch')?.dataset.at ?? null,
        m: moveTo(destination.url),
      }),
    )
    event.signal.addEventListener('abort', () => drop(at), { once: true })
  } catch {}
}

function changes(state: unknown): boolean {
  const there = typeof state === 'object' && state !== null ? (state as { worn?: unknown }).worn : undefined

  return JSON.stringify(there) !== JSON.stringify(worn())
}

function swap(event: PageSwapEvent) {
  const { activation, viewTransition } = event

  if (!viewTransition || depart(event)) return

  if (!reducedMotion() && activation?.navigationType === 'traverse' && changes(activation.entry.getState())) return
  viewTransition.ready.catch(() => {})
  viewTransition.skipTransition()
}

window.addEventListener(
  'pointerdown',
  (event) => {
    press = { x: event.clientX, y: event.clientY, at: performance.now() }
  },
  { capture: true, passive: true },
)

if ('navigation' in window) window.navigation.addEventListener('navigate', leave)

window.addEventListener('pageswap', swap)

window.addEventListener('pagereveal', arrive)

arrive()
