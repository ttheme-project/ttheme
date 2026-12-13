import {
  firstSpot,
  type Layout,
  moveSpot,
  type Spot,
  slotsAt,
  TABS_COLS,
  TABS_ROWS,
  validSpot,
} from '../../core/builder-layout.ts'
import { unbuilt } from '../../messages/tui/palette-editor.ts'
import type { Tone } from '../bar.ts'
import { lineStep } from '../keys.ts'
import { type Action, ANY } from '../kit/action.ts'
import type { Modal, Mode } from './types.ts'

export const UNBUILT = unbuilt(TABS_COLS, TABS_ROWS)

const SPOT_WAYS = new Map<string, 'left' | 'right' | 'next' | 'previous'>([
  ['left', 'left'],
  ['right', 'right'],
  ['tab', 'next'],
  ['shift-tab', 'previous'],
])

interface State {
  inspect: { readonly spot: Spot | undefined } | undefined
  scene: number
  readonly modal: Modal | undefined
  readonly mode: Mode
}

interface Host {
  state: State
  layout: () => Layout | undefined
  slot: () => number
  say: (text: string | undefined, tone?: Tone) => void
  open: (slot: number) => void
}

export class Inspector {
  private readonly state: State
  private readonly layout: () => Layout | undefined
  private readonly slot: () => number
  private readonly say: (text: string | undefined, tone?: Tone) => void
  private readonly open: (slot: number) => void

  constructor(host: Host) {
    this.state = host.state
    this.layout = host.layout
    this.slot = host.slot
    this.say = host.say
    this.open = host.open
  }

  actions(): Action[] {
    return [
      { name: 'relayout', keys: [ANY], run: () => this.relayout() },
      { name: 'close', keys: ['i', 'esc'], enabled: () => this.laid(), run: () => this.closeSpot() },
      {
        name: 'move',
        keys: ['down', 'up', 'right', 'left', 'tab', 'shift-tab'],
        enabled: () => this.laid(),
        run: (key) => this.stepSpot(key),
      },
      {
        name: 'scene',
        keys: ['shift-right', 'shift-left'],
        enabled: () => this.laid(),
        run: (key) => this.spotScene(key),
      },
      { name: 'jump', keys: ['enter'], enabled: () => this.laid(), run: () => this.jump() },
    ]
  }

  start(): void {
    const layout = this.layout()

    if (!layout) {
      this.say(UNBUILT, 'warn')

      return
    }

    this.state.inspect = { spot: firstSpot(layout, this.slot()) }
  }

  point(spot: Spot): void {
    const state = this.state

    if (state.mode === 'seeds' || state.modal || !this.layout()) {
      return
    }

    const at = state.inspect?.spot
    const again = at !== undefined && at.pane === spot.pane && at.line === spot.line && at.run === spot.run
    state.inspect = again ? undefined : { spot }
  }

  close(): void {
    if (!this.state.modal) {
      this.state.inspect = undefined
    }
  }

  here(): { text: number; ground: number } | undefined {
    const layout = this.layout()
    const spot = this.state.inspect?.spot

    return layout && spot ? slotsAt(layout, spot) : undefined
  }

  private laid(): boolean {
    return this.layout() !== undefined
  }

  private relayout(): boolean {
    if (!this.layout()) {
      this.state.inspect = undefined
    }

    return false
  }

  private closeSpot(): void {
    this.state.inspect = undefined
  }

  private stepSpot(key: string): boolean {
    const layout = this.layout()

    if (!layout) {
      return false
    }

    const line = lineStep(key, true)
    const way = line === undefined ? SPOT_WAYS.get(key) : line < 0 ? 'up' : 'down'

    if (!way) {
      return false
    }

    this.state.inspect = { spot: moveSpot(layout, validSpot(layout, this.state.inspect?.spot), way) }

    return true
  }

  private spotScene(key: string): boolean {
    if (!this.layout()) {
      return false
    }

    this.state.scene += key === 'shift-left' ? -1 : 1
    this.state.inspect = { spot: undefined }

    return true
  }

  private jump(): void {
    const here = this.here()

    if (!here) {
      return
    }

    const slot = here.ground !== 0 ? here.ground : here.text
    this.state.inspect = undefined
    this.open(slot)
  }
}
