import type { Hex, Oklch } from '../../core/color.ts'
import { ROLES } from '../../core/contrast.ts'
import { need } from '../../core/need.ts'
import { PLANE_CHROMA } from '../../core/plane.ts'
import { BASE, grey } from '../../core/slots.ts'
import { type Partner, room, solveLightness } from '../../core/tune.ts'
import {
  baseMovesAlone,
  chromaStops,
  greyNeedsChroma,
  ratioStops,
  scopeMoves,
} from '../../messages/tui/palette-editor.ts'
import type { Tone } from '../bar.ts'
import { DRAG, type History } from '../history.ts'
import type { Action } from '../kit/action.ts'
import type { Swatches } from './swatches.ts'
import type { Look, Tuning } from './types.ts'

export interface Channel {
  key: keyof Oklch
  label: string
  min: number
  max: number
  step: number
  digits: number
  wraps?: true
}

export const CHANNELS: [Channel, Channel, Channel] = [
  { key: 'l', label: 'Lightness', min: 0, max: 1, step: 0.01, digits: 2 },
  { key: 'c', label: 'Chroma', min: 0, max: PLANE_CHROMA, step: 0.005, digits: 3 },
  { key: 'h', label: 'Hue', min: 0, max: 360, step: 1, digits: 0, wraps: true },
]

export function channelOf(index: number): Channel {
  return need(CHANNELS[index], 'a color channel')
}

export const FAST = 5
export const HUE_STEP = 5
export const CONTRAST = CHANNELS.length
export const SCOPES = ['this', 'pair', 'normals', 'brights', 'accents'] as const

export type Scope = (typeof SCOPES)[number]

const NORMALS = ROLES.map((role) => BASE.length + role)
const BRIGHTS = ROLES.map((role) => BASE.length + 8 + role)

export function scopeSlots(scope: Scope, slot: number): number[] {
  const ansi = slot - BASE.length

  if (ansi < 0 || scope === 'this') {
    return [slot]
  }

  if (scope === 'pair') {
    return [BASE.length + (ansi % 8), BASE.length + 8 + (ansi % 8)]
  }

  const set = scope === 'normals' ? NORMALS : scope === 'brights' ? BRIGHTS : [...NORMALS, ...BRIGHTS]

  return set.includes(slot) ? set : [slot]
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const JUMPS = new Set(['jump', 'hex', 'paste', 'reset'])

export const C_MAX = CHANNELS[1].max

export function handleOf(key: string, contrast: boolean): string | undefined {
  if (key === 'up' || key === 'down' || key === 'pgup' || key === 'pgdn') {
    return 'l'
  }

  if (key === 'left' || key === 'right' || key === 'shift-left' || key === 'shift-right') {
    return contrast ? 'ratio' : key.startsWith('shift') ? 'h' : 'c'
  }

  if (key === ',' || key === '.') {
    return contrast ? undefined : 'h'
  }

  return key === 'home' || key === 'end' || /^[0-9]$/.test(key) ? 'jump' : undefined
}

export const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export function alongside(range: { min: number; max: number; step: number; wraps?: boolean }, at: number): number {
  const top = range.wraps ? range.max - range.step : range.max

  return Math.min(top, Math.round((range.min + (range.max - range.min) * at) / range.step) * range.step)
}

interface Host {
  swatches: Swatches
  history: History<Look>
  slot: () => number
  say: (text: string | undefined, tone?: Tone) => void
  partner: () => Partner
  ratio: () => number
  originalAt: (slot: number) => Hex
  set: (slot: number, color: Hex) => void
  openHex: () => void
  linkKey: () => void
  apply: () => void
}

export class Tuner {
  channel = 0
  scope: Scope = 'this'
  tuning: Tuning | undefined
  holds = new Map<number, number>()
  private readonly swatches: Swatches
  private readonly history: History<Look>
  private readonly slot: () => number
  private readonly say: (text: string | undefined, tone?: Tone) => void
  private readonly partner: () => Partner
  private readonly ratio: () => number
  private readonly originalAt: (slot: number) => Hex
  private readonly set: (slot: number, color: Hex) => void
  private readonly openHex: () => void
  private readonly linkKey: () => void
  private readonly apply: () => void

  constructor(host: Host) {
    this.swatches = host.swatches
    this.history = host.history
    this.slot = host.slot
    this.say = host.say
    this.partner = host.partner
    this.ratio = host.ratio
    this.originalAt = host.originalAt
    this.set = host.set
    this.openHex = host.openHex
    this.linkKey = host.linkKey
    this.apply = host.apply
  }

  get held(): number | undefined {
    return this.tuning && this.holds.get(this.slot())
  }

  scoped(): number[] {
    return scopeSlots(this.scope, this.slot())
  }

  start(): Tuning {
    const tuning: Tuning = { from: this.swatches.snapshot(), mark: this.history.mark() }
    this.holds = new Map()
    this.tuning = tuning
    this.hold()

    return tuning
  }

  keep(tuning: Tuning): void {
    this.history.fold(tuning.mark)
    this.tuning = undefined
  }

  actions(tuning: Tuning): Action[] {
    return [
      {
        name: 'lightness',
        keys: ['up', 'down', 'pgup', 'pgdn'],
        run: (key) => this.adjust(key, () => this.stepLightness(key)),
      },
      {
        name: 'chroma',
        keys: ['right', 'left'],
        run: (key) => this.adjust(key, () => this.stepChroma(key)),
      },
      {
        name: 'hue',
        keys: ['shift-right', 'shift-left'],
        run: (key) => this.adjust(key, () => this.stepHue(key)),
      },
      {
        name: 'nudge-hue',
        keys: ['.', ','],
        enabled: () => this.channel !== CONTRAST,
        run: (key) => this.adjust(key, () => this.nudgeHue(key)),
      },
      {
        name: 'edge',
        keys: ['home', 'end'],
        run: (key) => this.adjust(key, () => this.edgeValue(key)),
      },
      { name: 'level', keys: DIGITS, run: (key) => this.adjust(key, () => this.setLevel(key)) },
      { name: 'channel', keys: ['tab', 'shift-tab'], run: () => this.flipChannel() },
      { name: 'scope', keys: ['a'], run: () => this.rescope() },
      { name: 'hex', keys: ['#'], run: () => this.openHex() },
      { name: 'link', keys: ['l'], run: () => this.linkKey() },
      { name: 'reset', keys: ['r'], run: () => this.take(this.originalAt(this.slot()), 'reset') },
      { name: 'apply', keys: ['s', 'ctrl-s'], run: () => this.apply() },
      { name: 'keep', keys: ['enter'], run: () => this.keep(tuning) },
      { name: 'cancel', keys: ['esc'], run: () => this.cancel(tuning) },
    ]
  }

  take(color: Hex, edit: string): void {
    const tuning = this.tuning
    const slot = this.slot()

    if (!tuning) {
      this.set(slot, color)

      return
    }

    this.stepped(edit, () => {
      this.swatches.put(slot, color)
      this.holds.set(slot, this.swatches.lchAt(slot).c)
      this.swatches.trail([slot])
    })
  }

  grasp(channel: number): Tuning {
    const tuning = this.tuning ?? this.start()
    this.channel = channel

    return tuning
  }

  slide(channel: number, fraction: number): void {
    const at = Math.min(1, Math.max(0, fraction))

    this.stepped(DRAG, () => {
      if (channel === CONTRAST) {
        this.reach(21 ** at)
      } else {
        this.put(alongside(channelOf(channel), at))
      }
    })
  }

  plane(lightness: number, chroma: number): void {
    this.stepped(DRAG, () => {
      this.channel = 0
      this.put(lightness)
      this.channel = 1
      this.put(chroma)
    })
  }

  scroll(step: number): void {
    this.channel = 0
    this.stepped('l', () => this.step(-step))
  }

  scopeTo(scope: Scope): void {
    if (scope !== 'this' && scopeSlots(scope, this.slot()).length <= 1) {
      return
    }

    this.scope = scope
    this.hold()
    const n = this.scoped().length
    this.say(scopeMoves(n))
  }

  private adjust(key: string, change: () => void): boolean {
    const handle = handleOf(key, this.channel === CONTRAST)

    if (!handle) {
      return false
    }

    this.stepped(handle, change)

    return true
  }

  private flipChannel(): void {
    this.channel = this.channel === CONTRAST ? 0 : CONTRAST
  }

  private rescope(): void {
    if (this.slot() < BASE.length) {
      this.say(baseMovesAlone(), 'warn')

      return
    }

    const at = SCOPES.indexOf(this.scope)

    for (let i = 1; i <= SCOPES.length; i++) {
      const next = need(SCOPES[(at + i) % SCOPES.length], 'a scope')

      if (next === 'this' || scopeSlots(next, this.slot()).length > 1) {
        if (this.tuning) {
          this.scopeTo(next)
        }

        return
      }
    }
  }

  private cancel(tuning: Tuning): void {
    this.history.drop(tuning.mark)
    this.swatches.restore(tuning.from)
    this.tuning = undefined
  }

  private hold(): void {
    for (const slot of this.scoped()) {
      if (!this.holds.has(slot)) {
        this.holds.set(slot, this.swatches.lchAt(slot).c)
      }
    }
  }

  private stepped(handle: string, change: () => void): void {
    this.history.change(change, JUMPS.has(handle) ? undefined : handle)
  }

  private stepLightness(key: string): void {
    this.channel = 0
    this.step((key === 'up' || key === 'pgup' ? 1 : -1) * (key.startsWith('pg') ? FAST : 1))
  }

  private stepChroma(key: string): void {
    const sign = key === 'left' ? -1 : 1

    if (this.channel === CONTRAST) {
      this.reach(this.ratio() + sign * 0.1)
    } else {
      this.channel = 1
      this.step(sign)
    }
  }

  private stepHue(key: string): void {
    const sign = key === 'shift-left' ? -1 : 1

    if (this.channel === CONTRAST) {
      this.reach(this.ratio() + sign * 0.5)
    } else {
      this.channel = 2
      this.step(sign * HUE_STEP)
    }
  }

  private nudgeHue(key: string): void {
    if (this.channel !== CONTRAST) {
      this.channel = 2
      this.step(key === ',' ? -1 : 1)
    }
  }

  private edgeValue(key: string): void {
    if (this.channel === CONTRAST) {
      this.reach(key === 'home' ? (this.partner().floor ?? 1) : 21)
    } else {
      const channel = channelOf(this.channel)
      this.put(key === 'home' ? channel.min : channel.wraps ? channel.max - channel.step : channel.max)
    }
  }

  private setLevel(key: string): void {
    if (this.channel === CONTRAST) {
      if (key !== '0') {
        this.reach(Number(key))
      }
    } else {
      const channel = channelOf(this.channel)
      this.put(channel.min + ((channel.max - channel.min) * Number(key)) / 10)
    }
  }

  private reach(target: number): void {
    const swatches = this.swatches
    const slot = this.slot()
    const at = swatches.lchAt(slot)
    const against = swatches.hexAt(this.partner().against)
    const solved = solveLightness(swatches.hexAt(slot), at, this.holds.get(slot) ?? at.c, against, target)

    if (solved.stops !== undefined) {
      this.say(ratioStops(solved.stops.toFixed(2)), 'warn')
    }

    swatches.lay(slot, solved)
  }

  private step(steps: number): void {
    const channel = channelOf(this.channel)
    const was = this.swatches.lchAt(this.slot())[channel.key]
    this.put(was + channel.step * steps)
  }

  private put(raw: number): void {
    const { holds } = this
    const swatches = this.swatches
    const slot = this.slot()
    const channel = channelOf(this.channel)

    const value = channel.wraps
      ? ((raw % channel.max) + channel.max) % channel.max
      : clamp(raw, channel.min, channel.max)

    const rounded = Math.round(value * 10_000) / 10_000
    const at = swatches.lchAt(slot)
    const others = this.scoped().filter((s) => s !== slot)
    const round = (n: number) => Math.round(n * 10_000) / 10_000

    if (channel.key === 'c') {
      const most = room(at.l, at.h)

      if (rounded > most) {
        this.say(chromaStops(most.toFixed(3)), 'warn')
      }

      const next = Math.min(rounded, most)
      const delta = next - at.c
      holds.set(slot, next)
      swatches.place(slot, at.l, next, at.h)

      for (const s of others) {
        const o = swatches.lchAt(s)
        const want = round(clamp((holds.get(s) ?? o.c) + delta, 0, C_MAX))
        holds.set(s, want)
        swatches.place(s, o.l, want, o.h)
      }

      swatches.trail([slot, ...others])

      return
    }

    const delta = channel.key === 'h' ? ((((rounded - at.h) % 360) + 540) % 360) - 180 : rounded - at.l
    swatches.place(
      slot,
      channel.key === 'l' ? rounded : at.l,
      holds.get(slot) ?? at.c,
      channel.key === 'h' ? rounded : at.h,
    )

    if (channel.key === 'h' && grey(swatches.hexAt(slot))) {
      this.say(greyNeedsChroma(), 'warn')
    }

    for (const s of others) {
      const o = swatches.lchAt(s)
      swatches.place(
        s,
        channel.key === 'l' ? round(clamp(o.l + delta, 0, 1)) : o.l,
        holds.get(s) ?? o.c,
        channel.key === 'h' ? round((((o.h + delta) % 360) + 360) % 360) : o.h,
      )
    }

    swatches.trail([slot, ...others])
  }
}
