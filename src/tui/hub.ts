import type { Hex } from '../core/color.ts'
import { characters } from '../core/text.ts'
import { hubTitle } from '../messages/tui/hub.ts'
import { chase } from './motion.ts'
import { markOf, tabOf, tipOf } from './parts.ts'
import { LOOKS, type Paint, painter } from './style.ts'
import { zone } from './zones.ts'

export const HUB_TABS = [
  { name: 'preview', title: hubTitle('preview') },
  { name: 'browse', title: hubTitle('browse') },
  { name: 'config', title: hubTitle('config') },
] as const

export type HubTab = (typeof HUB_TABS)[number]['name']

export const HUB_CLOSED = 10
export const HUB_SWITCH = 20
export const HUB_UPDATE = 30

export function hubOf(env: Record<string, string | undefined>): HubTab | undefined {
  return HUB_TABS.find((tab) => tab.name === env.TTHEME_HUB)?.name
}

export function hubFrom(env: Record<string, string | undefined>): HubTab | undefined {
  return HUB_TABS.find((tab) => tab.name === env.TTHEME_HUB_FROM)?.name
}

export interface HubSpot {
  kind: 'hub'
  tab: HubTab
}

export function hubGoto(active: HubTab, step: number): number {
  const at = HUB_TABS.findIndex((tab) => tab.name === active)

  return HUB_SWITCH + ((at + step + HUB_TABS.length) % HUB_TABS.length) + 1
}

export function hubTo(tab: HubTab): number {
  return HUB_SWITCH + HUB_TABS.findIndex((one) => one.name === tab) + 1
}

interface Span {
  x: number
  w: number
}

function spanOf(tab: HubTab): Span {
  const at = HUB_TABS.findIndex((one) => one.name === tab)
  const x = HUB_TABS.slice(0, at).reduce((sum, one) => sum + characters(one.title).length + 2, 0)

  return { x, w: characters(HUB_TABS[at]?.title ?? '').length + 2 }
}

export class HubSlide {
  private readonly to: Span
  private x: number
  private w: number

  constructor(active: HubTab, from?: HubTab) {
    this.to = spanOf(active)
    const start = spanOf(from ?? active)
    this.x = start.x
    this.w = start.w
  }

  thumb(): Span {
    return { x: this.x, w: this.w }
  }

  moving(): boolean {
    return this.x !== this.to.x || this.w !== this.to.w
  }

  step(): boolean {
    this.x = chase(this.x, this.to.x)
    this.w = chase(this.w, this.to.w)

    return this.moving()
  }
}

function slid(p: Paint, label: string, from: number, thumb: Span): string {
  const chars = characters(label)
  let out = ''
  let run = ''
  let inside: boolean | undefined

  const flush = () => {
    if (run) {
      out += inside ? p.pill(run) : p.track(run)
    }

    run = ''
  }

  chars.forEach((ch, i) => {
    const x = from + i
    const now = x >= thumb.x && x < thumb.x + thumb.w

    if (now !== inside) {
      flush()
      inside = now
    }

    run += ch
  })

  flush()

  return out
}

export interface HubLook {
  inks?: readonly Hex[]
  thumb?: Span
  tips?: boolean
}

export function hubBar(active: HubTab, color: boolean, look: HubLook = {}): string {
  const p = painter(color)
  const mark = markOf(p, look.inks)
  const at = HUB_TABS.findIndex((tab) => tab.name === active)
  const thumb = look.thumb ?? spanOf(active)
  let x = 0

  const tabs = HUB_TABS.map(({ name, title }, i) => {
    const spot: HubSpot = { kind: 'hub', tab: name }
    const on = name === active
    const key = look.tips && !on ? (i === (at + 1) % HUB_TABS.length ? 'tab' : 'shift+tab') : undefined
    const zoned = (text: string) => zone(spot, text, on ? undefined : LOOKS.flat)

    if (!p.color) {
      return tabOf(p, key ? `${tipOf(p, key)} ${title}` : title, on, zoned)
    }

    const label = ` ${title} `
    const drawn = key ? `${p.track(' ')}${tipOf(p, key)}${p.track(label)}` : slid(p, label, x, thumb)
    x += characters(label).length

    return zoned(look.tips && on ? p.pill(label) : drawn)
  })

  return ` ${mark ? `${mark}  ` : ''}${tabs.join(p.color ? '' : ' ')}`
}
