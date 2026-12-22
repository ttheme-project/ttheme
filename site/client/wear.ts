import type { Point } from '@/lib/facets'
import { type Mode, MODE_EVENT, type Setting } from '@/lib/mode'
import { inMode, type Shade, type Theme } from '@/lib/themes'
import {
  LABEL,
  MARKS,
  OWN,
  SHOW_EVENT,
  type Shown,
  SIGNS,
  SLOTS,
  TONES,
  type Vars,
  WEAR_EVENT,
  WEAR_KEY,
  wearIcon,
  wearOwn,
  wearVars,
  withMarks,
} from '@/lib/wear'
import { reducedMotion } from './dom'
import { mode, setting, store, watch } from './mode'
import { partsInSight, settled, settling, slot, wakeAll } from './settling'
import { respeculate } from './speculation'

type Rgb = [number, number, number]

const COLOR = /^#[0-9a-f]{6}$/i

const FADE: KeyframeEffectOptions = { duration: 400, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }

interface Fade {
  clock: Animation
  goal: Vars
  painted: Map<string, Rgb>
}

const root = document.documentElement

const { body } = document

const chrome = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')

let fading: Fade | null = null

function isShade(value: unknown): value is Shade {
  if (typeof value !== 'object' || value === null) return false
  const shade = value as Partial<Shade>

  return (
    Array.isArray(shade.ansi) &&
    shade.ansi.length === 16 &&
    shade.ansi.every((color) => COLOR.test(color)) &&
    Array.isArray(shade.gate) &&
    [shade.background, shade.foreground, shade.cursor, shade.selectionBackground].every((color) =>
      COLOR.test(String(color)),
    )
  )
}

function isTheme(value: unknown): value is Theme {
  if (typeof value !== 'object' || value === null) return false
  const theme = value as Partial<Theme>

  return (
    typeof theme.name === 'string' &&
    (theme.mode === 'dark' || theme.mode === 'light') &&
    isShade(value) &&
    isShade(theme.other)
  )
}

let fallen: Theme | null = null

function fallback(): Theme | null {
  if (fallen) return fallen

  try {
    const text = document.querySelector('script[data-fallback]')?.textContent
    const theme: unknown = text ? JSON.parse(text) : null
    fallen = isTheme(theme) ? theme : null
  } catch {
    fallen = null
  }

  return fallen
}

export function recall(): Theme | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(WEAR_KEY) ?? 'null')
    const theme = typeof stored === 'object' && stored !== null ? (stored as { t?: unknown }).t : null

    return isTheme(theme) ? theme : null
  } catch {
    return null
  }
}

export function chosen(): Theme | null {
  return recall() ?? fallback()
}

export function remember(theme: Theme) {
  const v = { dark: wearVars(inMode(theme, 'dark')), light: wearVars(inMode(theme, 'light')) }
  const value = JSON.stringify({ v, t: theme })

  try {
    if (localStorage.getItem(WEAR_KEY) === value) return
    localStorage.setItem(WEAR_KEY, value)
  } catch {
    return
  }

  respeculate()
}

function rgb(color: string): Rgb {
  const value = Number.parseInt(color.slice(1), 16)

  return [value >> 16, (value >> 8) & 255, value & 255]
}

function hex(color: Rgb): string {
  return `#${color.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

function mix(from: Rgb, to: Rgb, progress: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * progress,
    from[1] + (to[1] - from[1]) * progress,
    from[2] + (to[2] - from[2]) * progress,
  ]
}

function same(slots: Vars, other: Vars): boolean {
  return (
    slots.length === other.length &&
    slots.every(([slot, color], index) => other[index]?.[0] === slot && other[index]?.[1] === color)
  )
}

function settle() {
  fading?.clock.cancel()
  fading = null
  settled()
}

function badge() {
  if (!icon) return
  const href = wearIcon(slot('--bg'), slot('--fg'), MARKS.map(slot))

  if (icon.getAttribute('href') !== href) icon.href = href
}

function land() {
  settle()
  badge()
  root.style.scrollbarColor = getComputedStyle(body).scrollbarColor
}

function changes(slots: Vars): boolean {
  return fading ? !same(slots, fading.goal) : slots.some(([name, color]) => slot(name) !== color)
}

function fade(slots: Vars) {
  const was = fading

  const fades = slots.map(([name, color]) => {
    const worn = slot(name)

    return { name, from: was?.painted.get(name) ?? rgb(COLOR.test(worn) ? worn : color), to: rgb(color) }
  })

  const timing = new KeyframeEffect(null, null, reducedMotion() ? { duration: 0 } : FADE)
  const clock = new Animation(timing)
  const mine: Fade = { clock, goal: slots, painted: new Map(was?.painted) }

  const step = () => {
    if (fading !== mine) return
    const progress = clock.playState === 'finished' ? 1 : (timing.getComputedTiming().progress ?? 0)

    for (const { name, from, to } of fades) {
      const color = mix(from, to, progress)
      mine.painted.set(name, color)
      body.style.setProperty(name, hex(color))
    }

    chrome?.setAttribute('content', slot('--bg'))
    requestAnimationFrame(progress < 1 ? step : end)
  }

  const end = () => {
    if (fading === mine) land()
  }

  was?.clock.cancel()
  fading = mine
  clock.play()
  requestAnimationFrame(step)
}

function wear(vars: Vars, light: boolean, origin: Point | null) {
  const slots = withMarks(vars).filter(([name]) => SLOTS.includes(name) || TONES.includes(name) || MARKS.includes(name))

  const parts = changes(slots) ? partsInSight() : null
  document.dispatchEvent(new CustomEvent<Shown>(SHOW_EVENT, { detail: { vars, origin, instant: false } }))

  if (parts) settling(parts)

  for (const [name, value] of vars) if (name === LABEL || OWN.includes(name)) body.style.setProperty(name, value)
  root.dataset.mode = light ? 'light' : 'dark'
  root.style.colorScheme = light ? 'light only' : 'dark only'

  if (parts) fade(slots)
}

export function show(theme: Theme, origin: Point | null = null) {
  const worn = inMode(theme, mode())

  wear([...wearVars(worn), ...wearOwn(worn)], worn.mode === 'light', origin)
}

export function worn(): Vars {
  return [...SLOTS, ...SIGNS, ...MARKS].map((name): [string, string] => [name, slot(name)])
}

function handed(text: string): { vars: Vars; light: boolean; origin: Point | null } | null {
  try {
    const { v, l, p } = JSON.parse(text) as { v: Vars; l: boolean; p: unknown }

    const origin =
      Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number' ? { x: p[0], y: p[1] } : null

    return { vars: v, light: l, origin }
  } catch {
    return null
  }
}

export function arrive() {
  const text = root.dataset.handoff

  if (text === undefined) return
  const own = handed(text)

  if (!own) return
  delete root.dataset.handoff
  const bound = new Map(fading?.goal)
  settle()
  document.dispatchEvent(new CustomEvent<Shown>(SHOW_EVENT, { detail: { vars: worn(), origin: null, instant: true } }))
  wear(
    own.vars.map(([name, value]) => [name, bound.get(name) ?? value]),
    own.light,
    own.origin,
  )

  if (!fading) land()
}

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  wakeAll()

  if (!fading) return

  for (const [name, color] of fading.goal) body.style.setProperty(name, color)
  chrome?.setAttribute('content', slot('--bg'))
  land()
})

export function current(): string {
  try {
    const name: unknown = JSON.parse(slot(LABEL))

    return typeof name === 'string' ? name : ''
  } catch {
    return ''
  }
}

export function choose(theme: Theme) {
  remember(theme)
  const event = new CustomEvent<Theme>(WEAR_EVENT, { detail: theme, cancelable: true })

  if (document.dispatchEvent(event)) show(theme)
}

export function onWear(listener: (theme: Theme) => void): () => void {
  const handle = (event: Event) => {
    event.preventDefault()
    listener((event as CustomEvent<Theme>).detail)
  }

  document.addEventListener(WEAR_EVENT, handle)

  return () => document.removeEventListener(WEAR_EVENT, handle)
}

export function onMode(listener: (mode: Mode) => void): () => void {
  const handle = (event: Event) => {
    event.preventDefault()
    listener((event as CustomEvent<Mode>).detail)
  }

  document.addEventListener(MODE_EVENT, handle)

  return () => document.removeEventListener(MODE_EVENT, handle)
}

function dress() {
  const theme = chosen()
  const event = new CustomEvent<Mode>(MODE_EVENT, { detail: mode(), cancelable: true })

  if (document.dispatchEvent(event) && theme) show(theme)
}

function follow() {
  root.dataset.setting = setting()

  if (root.dataset.mode !== mode()) dress()
}

export function choosing(next: Setting) {
  store(next)
  respeculate()
  follow()
}

watch(follow)

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  root.dataset.setting = setting()

  if (root.dataset.mode !== mode() || chosen()?.name !== current()) dress()
})
