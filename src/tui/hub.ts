import type { Hex } from '../core/color.ts'
import { hubTitle } from '../messages/tui/hub.ts'
import { cap } from './keycaps.ts'
import { markOf } from './parts.ts'
import { LOOKS, painter } from './style.ts'
import { type Span, spanOf, trackOf } from './track.ts'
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

const TITLES = HUB_TABS.map((tab) => tab.title)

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

export function hubSpan(tab: HubTab): Span {
  return spanOf(
    TITLES,
    HUB_TABS.findIndex((one) => one.name === tab),
  )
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
  const n = HUB_TABS.length

  const tips = look.tips
    ? HUB_TABS.map((_, i) => (i === at ? undefined : cap(i === (at + 1) % n ? 'tab' : 'shift+tab')))
    : undefined

  const tabs = trackOf(p, TITLES, at, {
    ...(look.thumb ? { thumb: look.thumb } : {}),
    ...(tips ? { tips } : {}),
    zone: (i, text) => {
      const tab = HUB_TABS[i]?.name ?? active
      const spot: HubSpot = { kind: 'hub', tab }

      return zone(spot, text, i === at ? undefined : LOOKS.flat)
    },
  })

  return ` ${mark ? `${mark}  ` : ''}${tabs}`
}
