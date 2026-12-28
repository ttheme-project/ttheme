import {
  Blend,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode,
  Image,
  Link,
  Link2,
  List,
  Moon,
  Plus,
  Redo2,
  RotateCcw,
  Sparkles,
  Sun,
  Undo2,
  Unlink,
  X,
} from 'lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DialogTrigger } from '@/components/ui/dialog'
import { Empty, EmptyFace } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Slider } from '@/components/ui/slider'
import { TabsPanel } from '@/components/ui/tabs'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup } from '@/components/ui/toggle-group'
import {
  type AboutView,
  type Gate,
  type ModesView,
  type PairView,
  type PickerView,
  type RowFormat,
  type Rows,
  type RowView,
  type SeedRow,
  slotVars,
  type StatusView,
} from '@/lib/builder-view'
import { Icon } from '@/lib/icons'
import type { Mode } from '@/lib/mode'
import { shortName } from '@/lib/themes'
import { capitalize, cn } from '@/lib/utils'
import { FORMATS, planeRows, type SlotView } from '@/lib/view-types'
import { PLANE_BOTTOM, PLANE_TOP } from '../../src/core/plane.ts'
import { AnsiStrip } from './ansi-strip'
import { PictureDrop, PicturePanel } from './builder-picture'
import { Mark } from './mark'
import { PaletteMark } from './palette-mark'
import { ChecksHead, SectionLabel } from './palette-parts'
import { PhraseText } from './phrase'
import { PictureList } from './picture-list'
import { GateRows, Group, Swatch, Verdict } from './slot-list'
import { MODE_CELL } from './window-mode'
import { DetailChecks, passText } from './workspace-details'
import { GateButton, TitleFacts, TitleLine, WorkspaceBar, WorkspaceTitle } from './workspace-shell'

const at = (value: number) => `${(value * 100).toFixed(2)}%`

function Changed({ on }: { on: boolean }) {
  return (
    <span hidden={!on} data-changed-dot class="text-xs leading-none text-warning">
      <span aria-hidden="true">●</span>
      <span class="sr-only">changed</span>
    </span>
  )
}

export function StartLabel({ source }: { source: string | null }) {
  return (
    <>
      <Icon node={Sparkles} class="size-3.5" />
      {source ? (
        <>
          <span>From</span>
          <span class="min-w-0 truncate font-semibold text-foreground" translate="no" safe>
            {shortName(source)}
          </span>
        </>
      ) : (
        <span>Start</span>
      )}
    </>
  )
}

export function ChangedLabel({ count }: { count: number }) {
  return (
    <>
      <i class={cn('size-1.75 flex-none rounded-full', count > 0 ? 'bg-warning' : 'bg-faint-foreground')} />
      <span>
        {count === 0 ? (
          <>
            <span class="max-[560px]:hidden bar-squeezed:hidden">Nothing</span>
            <span class="hidden max-[560px]:inline bar-squeezed:inline">0</span>
          </>
        ) : (
          count
        )}
        <span class="max-[560px]:sr-only bar-squeezed:sr-only"> changed</span>
      </span>
    </>
  )
}

export function BuilderBar({
  name,
  problem,
  source,
  mark,
  changed,
  gate,
  link,
}: {
  name: string
  problem: string | undefined
  source: string | null
  mark: string[]
  changed: number
  gate: Gate
  link: string | null
}) {
  return (
    <WorkspaceBar data-bar class="relative z-6 [grid-area:bar] max-[760px]:flex-wrap max-[760px]:py-3">
      <h1 class="sr-only">palette builder</h1>
      <WorkspaceTitle>
        <TitleLine>
          <div data-draft class="relative -ml-1 max-w-85 min-w-14">
            <input
              data-name
              aria-label="palette name"
              aria-invalid={problem ? 'true' : 'false'}
              aria-describedby="builder-name-problem"
              value={name}
              maxlength="40"
              spellcheck="false"
              autocomplete="off"
              autocapitalize="none"
              autocorrect="off"
              translate="no"
              class="h-7.5 max-w-full min-w-full [field-sizing:content] rounded-t-sm border-b-[1.5px] border-dashed border-transparent bg-transparent px-1 font-display text-display-sm font-black text-ellipsis outline-none hover:border-input focus:border-primary focus:bg-muted aria-invalid:border-destructive"
            />
            <p
              id="builder-name-problem"
              data-name-problem
              role="status"
              hidden={!problem}
              class="absolute top-full left-1 z-30 mt-1 rounded-lg border border-border bg-popover px-2 py-0.75 text-xs whitespace-nowrap text-destructive shadow-md"
              safe
            >
              {problem ? `The name ${problem}` : ''}
            </p>
          </div>
          <span data-draft data-bar-mark aria-hidden="true" class="flex flex-none">
            <PaletteMark colors={mark} size="title" />
          </span>
        </TitleLine>
        <TitleFacts>
          <PopoverTrigger
            popover="builder-start"
            render={(props) => (
              <Button {...props} variant="muted" size="chip" data-start class="min-w-0 font-normal">
                <span data-start-label class="flex min-w-0 items-center gap-1.5">
                  <StartLabel source={source} />
                </span>
                <Icon node={ChevronDown} class="size-3 flex-none opacity-70" />
              </Button>
            )}
          />
          <span data-draft data-gate-summary class="flex flex-none app:hidden">
            <GateSummary gate={gate} />
          </span>
        </TitleFacts>
      </WorkspaceTitle>
      <div class="flex flex-none items-center gap-2 max-[760px]:w-full max-[760px]:flex-wrap">
        <Toggle
          render={(props) => (
            <Button {...props} variant="outline" size="sm" data-changed hidden={changed === 0}>
              <span data-changed-label class="flex items-center gap-1.5">
                <ChangedLabel count={changed} />
              </span>
            </Button>
          )}
        />
        <span class="flex flex-none max-[760px]:-ml-1.5">
          <Button variant="ghost" size="icon-sm" data-undo aria-label="undo" title="Undo" disabled>
            <Icon node={Undo2} />
          </Button>
          <Button variant="ghost" size="icon-sm" data-redo aria-label="redo" title="Redo" disabled>
            <Icon node={Redo2} />
          </Button>
          <Button variant="ghost" size="icon-sm" data-reset aria-label="reset" title="Reset" disabled={changed === 0}>
            <Icon node={RotateCcw} />
          </Button>
        </span>
        {link ? (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              class="group/copy"
              aria-label="copy link"
              data-link-only
              data-copy={link}
              data-copy-hold="1400"
              data-copy-status="Copied"
            >
              <Icon node={Link} class="group-data-copied/copy:hidden" />
              <Icon node={Check} class="hidden group-data-copied/copy:block" />
            </Button>
            <PopoverTrigger
              popover="builder-add"
              render={(props) => (
                <Button {...props} size="sm" data-add>
                  <Icon node={Plus} />
                  <span>
                    Add<span class="max-[560px]:sr-only bar-squeezed:sr-only"> to ttheme</span>
                  </span>
                </Button>
              )}
            />
          </>
        ) : null}
        <DialogTrigger
          dialog="builder-export"
          render={(props) => (
            <Button {...props} size="sm" data-export-open hidden={link !== null}>
              <Icon node={Download} />
              <span class="max-[360px]:sr-only bar-squeezed:sr-only">Export</span>
            </Button>
          )}
        />
      </div>
    </WorkspaceBar>
  )
}

function SeedFields({ seeds }: { seeds: SeedRow[] }) {
  return (
    <>
      {seeds.map((seed) => (
        <label class="grid gap-1 text-sm">
          <span class="flex items-center justify-between gap-3">
            <span class="text-soft-foreground" safe>
              {seed.label}
            </span>
            <b data-seed-value={seed.key} class="font-mono text-xs font-semibold tabular-nums" safe>
              {seed.shown}
            </b>
          </span>
          <Slider
            track={seed.track}
            data-seed={seed.key}
            min={String(seed.min)}
            max={String(seed.max)}
            step={String(seed.step)}
            value={String(seed.value)}
          />
        </label>
      ))}
    </>
  )
}

export function SeedStrip({ list }: { list: string[] }) {
  return (
    <>
      {list.slice(0, 4).map((hex) => (
        <i class="h-full w-6 flex-none forced-color-adjust-none" style={`background:${hex}`} />
      ))}
      <AnsiStrip style={slotVars(list)} size="fill" />
    </>
  )
}

export function SeedsPanel({ seeds, list, open }: { seeds: SeedRow[]; list: string[]; open: boolean }) {
  return (
    <section data-panel-body="seeds" hidden={!open} class="grid content-start gap-3 pb-4">
      <div data-start-part="seeds" data-seed-fields class="grid gap-3 px-pane pt-3">
        <PictureDrop />
        <SeedFields seeds={seeds} />
      </div>
      <PicturePanel />
      <div data-seed-strip aria-hidden="true" class="mx-pane flex h-5 overflow-hidden rounded-md border">
        <SeedStrip list={list} />
      </div>
      <div class="flex flex-wrap gap-2 px-pane">
        <Button size="sm" data-seeds-keep>
          Keep these colors
        </Button>
        <Button variant="ghost" size="sm" data-seeds-cancel hidden>
          Cancel
        </Button>
        <Badge data-seed-default class="ml-auto self-center">
          default
        </Badge>
      </div>
    </section>
  )
}

export function GateSummary({ gate }: { gate: Gate }) {
  return (
    <PopoverTrigger
      popover="builder-gate"
      render={(props) => <GateButton {...props} marks={gate.lines.map((line) => line.ok)} />}
    />
  )
}

export function ContrastSummary({ gate }: { gate: Gate }) {
  const clear = gate.passed === gate.lines.length

  return (
    <>
      <span class={cn('font-semibold', clear ? 'text-soft-foreground' : 'text-warning')} safe>
        {passText(gate.lines)}
      </span>
      <span aria-hidden="true" data-slot="gate-cells" class="ml-auto">
        {gate.lines.map((line) => (
          <i data-ok={line.ok ? '' : undefined} />
        ))}
      </span>
    </>
  )
}

export function ContrastDrawer({ gate }: { gate: Gate }) {
  return (
    <Collapsible class="flex-none border-t border-input">
      <CollapsibleTrigger look="bar">
        <span class="text-2xs font-bold tracking-caps text-muted-foreground uppercase">contrast</span>
        <span data-draft data-contrast-summary class="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap">
          <ContrastSummary gate={gate} />
        </span>
        <Icon
          node={ChevronUp}
          class="size-3.5 flex-none text-muted-foreground group-data-open/collapsible:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ScrollArea>
          <div data-draft class="max-h-[min(--spacing(80),38dvh)] overflow-y-auto px-4 pb-2">
            <DetailChecks lines={gate.lines} />
          </div>
        </ScrollArea>
      </CollapsiblePanel>
    </Collapsible>
  )
}

export function GateChecks({ gate, names }: { gate: Gate; names: string[] }) {
  return (
    <>
      <div class="px-4 pt-4 pb-1">
        <ChecksHead summary={`Passes ${gate.passed} of ${gate.lines.length}`} />
      </div>
      <GateRows lines={gate.lines} names={names} />
    </>
  )
}

export function GatePopover({ gate, names }: { gate: Gate; names: string[] }) {
  return (
    <Popover id="builder-gate" label="contrast checks" align="start">
      <div data-draft data-gate-checks class="contents">
        <GateChecks gate={gate} names={names} />
      </div>
    </Popover>
  )
}

function Cell({ row, label }: { row: RowView; label: string }) {
  return (
    <button
      type="button"
      data-row={String(row.slot)}
      data-slot-open={String(row.slot)}
      data-open={row.open ? '' : undefined}
      aria-label={`${row.name} ${row.hex}${row.miss ? ', fails a contrast check' : ''}`}
      aria-expanded={String(row.open)}
      class="lit group/cell flex h-9 min-w-0 items-center gap-2 rounded-md px-1 text-left outline-none first:-ml-1 last:-mr-1 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-open:bg-transparent data-open:before:opacity-100"
      style={row.tint}
    >
      <Swatch hex={row.hex} size="cell" miss={row.miss} />
      <span class="grid min-w-0 flex-1 gap-px leading-tight">
        <span class="flex min-w-0 items-center gap-1.5 text-xs text-soft-foreground group-data-open/cell:text-foreground">
          <span class="truncate" safe>
            {label}
          </span>
          <Changed on={row.changed} />
        </span>
        <span class="truncate font-mono text-xs text-muted-foreground group-data-open/cell:text-foreground" safe>
          {row.value}
        </span>
      </span>
    </button>
  )
}

export function BaseRow({ row }: { row: RowView }) {
  return (
    <div
      data-row={String(row.slot)}
      data-open={row.open ? '' : undefined}
      class="lit grid h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-pane hover:bg-muted data-open:bg-transparent data-open:before:opacity-100"
    >
      <button
        type="button"
        data-slot-open={String(row.slot)}
        aria-label={`${row.name} ${row.hex}${row.miss ? ', fails a contrast check' : ''}`}
        aria-expanded={String(row.open)}
        class="flex min-w-0 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Swatch hex={row.hex} size="row" miss={row.miss} />
        <span class="flex min-w-0 items-center gap-1.5 text-sm font-medium">
          <span safe>{row.name}</span>
          <Changed on={row.changed} />
        </span>
      </button>
      <span class="font-mono text-xs text-soft-foreground tabular-nums" safe>
        {row.value}
      </span>
    </div>
  )
}

function LinkButton({ pair }: { pair: PairView }) {
  const on = pair.link === 'on'
  const names = `${pair.bright.name.toLowerCase()} to ${pair.normal.name.toLowerCase()}`
  const label = on ? `unlink ${names}` : `link ${names}`

  return (
    <Toggle
      pressed={on}
      data-link={String(pair.bright.slot)}
      aria-label={label}
      title={on ? `${pair.bright.name} follows ${pair.normal.name.toLowerCase()}` : capitalize(label)}
      class="grid size-6 place-items-center rounded-full text-faint-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-pressed:text-primary"
    >
      <Icon node={on ? Link2 : Unlink} class="size-3.5" />
    </Toggle>
  )
}

export function PairRow({ pair }: { pair: PairView }) {
  return (
    <div data-pair class="grid h-10 grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-1 px-pane">
      <Cell row={pair.normal} label={pair.label} />
      <LinkButton pair={pair} />
      <Cell row={pair.bright} label="Bright" />
    </div>
  )
}

export function ColorsPanel({ rows, format, hidden }: { rows: Rows; format: RowFormat; hidden: boolean }) {
  return (
    <section data-panel-body="colors" hidden={hidden} class="relative pb-6">
      <div class="flex h-11 items-center justify-between gap-2 border-b border-border px-pane">
        <span class="text-2xs font-bold tracking-caps text-muted-foreground uppercase">values</span>
        <RadioGroup label="values in the list">
          {(['oklch', 'hex'] as const).map((value) => (
            <RadioGroupItem name="row-format" value={value} checked={value === format} class="min-h-7 px-2.5 text-xs">
              {value}
            </RadioGroupItem>
          ))}
        </RadioGroup>
      </div>
      <Group name="base" count="4">
        <div data-draft data-base-rows>
          {rows.base.map((row) => (
            <BaseRow row={row} />
          ))}
        </div>
      </Group>
      <Group name="ansi" count="16">
        <div
          aria-hidden="true"
          class="grid h-7 grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-end gap-1 px-pane pb-1.5 text-2xs font-semibold text-muted-foreground"
        >
          <span>Normal 0–7</span>
          <span />
          <span class="pl-1">Bright 8–15</span>
        </div>
        <div data-draft data-pair-rows>
          {rows.pairs.map((pair) => (
            <PairRow pair={pair} />
          ))}
        </div>
      </Group>
      <Empty data-rows-empty hidden={!rows.empty}>
        Nothing changed yet <EmptyFace />
      </Empty>
      <div data-picker hidden class="absolute inset-x-3 z-20" />
    </section>
  )
}

export function PlaneRows({ s }: { s: SlotView }) {
  return (
    <>
      {planeRows({ top: PLANE_TOP, bottom: PLANE_BOTTOM }, s).map((background) => (
        <div class="flex-1" style={`background:${background}`} />
      ))}
    </>
  )
}

export function Lch({ s }: { s: SlotView }) {
  return (
    <>
      <span safe>{`L ${s.lch[0]}`}</span>
      <span safe>{`C ${s.lch[1]}`}</span>
      <span safe>{`H ${s.lch[2]}`}</span>
    </>
  )
}

export function ContrastHead({ p }: { p: PickerView }) {
  const { partner } = p
  const ok = partner.floor === undefined ? null : partner.ratio >= partner.floor

  return (
    <>
      <span class="text-muted-foreground" safe>{`◐ on ${partner.name}`}</span>
      <span class="inline-flex items-center gap-2">
        <b class="font-mono font-semibold tabular-nums" safe>{`${partner.ratio.toFixed(2)}:1`}</b>
        {ok === null ? null : (
          <span class={cn('text-2xs font-semibold', ok ? 'text-success' : 'text-warning')} safe>
            {ok ? `≥ ${partner.floor}` : `Under ${partner.floor}`}
          </span>
        )}
      </span>
    </>
  )
}

export function Checks({ s }: { s: SlotView }) {
  return (
    <>
      {s.checks.map((check) => (
        <li class="flex items-start gap-2 text-xs text-soft-foreground">
          <Verdict ok={check.ok} />
          <span class="pt-0.5" safe>
            {check.text}
          </span>
        </li>
      ))}
    </>
  )
}

export function Use({ s, panes }: { s: SlotView; panes: string[] }) {
  return (
    <>
      <p class="text-sm text-soft-foreground" safe>
        {s.use}
      </p>
      <p class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>Shown in</span>
        {panes.map((name, i) => (
          <span>
            <span safe>{name}</span>{' '}
            <b class="font-mono font-semibold text-foreground" safe>
              {String(s.uses[i] ?? 0)}
            </b>
          </span>
        ))}
      </p>
    </>
  )
}

export function PickerActions({ p }: { p: PickerView }) {
  return (
    <>
      {p.link === null ? null : (
        <Toggle
          pressed={p.link === 'on'}
          render={(props) => (
            <Button {...props} variant="outline" size="sm" data-picker-link>
              <Icon node={p.link === 'on' ? Link2 : Unlink} class="size-3.5" />
              {p.link === 'on' ? 'Follows its normal' : 'Moves alone'}
            </Button>
          )}
        />
      )}
      {p.origin ? (
        <Button variant="outline" size="sm" data-picker-back>
          <Icon node={RotateCcw} class="size-3.5" />
          <span safe>{`Back to ${p.origin.hex}`}</span>
        </Button>
      ) : null}
    </>
  )
}

export function PickerHead({ p }: { p: PickerView }) {
  const { s } = p

  return (
    <>
      <Swatch hex={s.hex} size="head" miss={s.miss} />
      <div class="grid min-w-0 flex-1">
        <span class="flex items-center gap-1.5 text-sm font-semibold">
          <span safe>{s.name}</span>
          <span class="sr-only">{s.miss ? 'fails a contrast check' : 'passes its contrast checks'}</span>
        </span>
        {s.key === s.name.toLowerCase() ? null : (
          <span class="font-mono text-xs text-muted-foreground" translate="no" safe>
            {s.key}
          </span>
        )}
      </div>
    </>
  )
}

export function Picker({ p, track, panes }: { p: PickerView; track: string; panes: string[] }) {
  const { s, partner } = p
  const value = s.formats[p.format]

  return (
    <div
      role="dialog"
      aria-label={`${s.name} ${s.hex}`}
      data-picker-card
      class="grid gap-3 rounded-3xl border-2 border-primary bg-popover p-3.25 text-popover-foreground shadow-lg motion-safe:animate-enter"
    >
      <div class="flex items-center gap-2.5">
        <div data-picker-head class="contents">
          <PickerHead p={p} />
        </div>
        <Button variant="ghost" size="icon-sm" aria-label="close" data-picker-close>
          <Icon node={X} />
        </Button>
      </div>
      <div
        data-plane
        class="relative flex h-32 cursor-crosshair touch-none flex-col overflow-hidden rounded-lg inset-ring inset-ring-black/12 select-none has-focus-visible:ring-2 has-focus-visible:ring-ring"
      >
        <div data-plane-rows aria-hidden="true" class="contents">
          <PlaneRows s={s} />
        </div>
        <i
          data-origin-plane
          data-slot="picker-origin"
          data-place="plane"
          aria-hidden="true"
          data-on={p.origin ? '' : undefined}
          style={p.origin ? `left:${at(p.origin.x)};top:${at(p.origin.y)}` : ''}
        />
        <i
          data-thumb-plane
          data-slot="picker-thumb"
          data-place="plane"
          aria-hidden="true"
          style={`left:${at(s.x)};top:${at(s.y)};background:${s.hex}`}
        />
        <input
          type="range"
          data-plane-l
          aria-label="lightness"
          min="0"
          max="100"
          step="1"
          value={String(Math.round(Number(s.lch[0]) * 100))}
          class="sr-only"
        />
        <input
          type="range"
          data-plane-c
          aria-label="chroma, as a share of the most this hue holds"
          min="0"
          max="100"
          step="1"
          value={String(Math.round(s.x * 100))}
          class="sr-only"
        />
      </div>
      <div data-lch class="-mt-1 flex justify-between font-mono text-xs text-muted-foreground">
        <Lch s={s} />
      </div>
      <div
        class="relative h-3 rounded-full inset-ring inset-ring-black/12 has-focus-visible:ring-2 has-focus-visible:ring-ring"
        style={`background:${track}`}
      >
        <i
          data-origin-hue
          data-slot="picker-origin"
          aria-hidden="true"
          data-on={p.origin ? '' : undefined}
          style={p.origin ? `left:${at(p.origin.along)};top:50%` : ''}
        />
        <i
          data-thumb-hue
          data-slot="picker-thumb"
          aria-hidden="true"
          style={`left:${at(s.along)};top:50%;background:${s.hex}`}
        />
        <input
          type="range"
          data-hue
          aria-label="hue"
          min="0"
          max="359"
          step="1"
          value={String(Math.round(s.hue) % 360)}
          class="absolute inset-0 m-0 size-full cursor-pointer appearance-none bg-transparent opacity-0"
        />
      </div>
      <div class="grid gap-1">
        <div data-contrast-head class="flex items-center justify-between gap-2 text-xs">
          <ContrastHead p={p} />
        </div>
        <div class="relative h-3 rounded-full bg-muted inset-ring inset-ring-border has-focus-visible:ring-2 has-focus-visible:ring-ring">
          {partner.ticks.map((tick) => (
            <i
              aria-hidden="true"
              class={cn(
                'pointer-events-none absolute top-0.5 bottom-0.5 w-px -translate-x-1/2',
                tick.floor ? 'bg-primary' : 'bg-faint-foreground',
              )}
              style={`left:${at(tick.at)}`}
            />
          ))}
          <i
            data-thumb-contrast
            data-slot="picker-thumb"
            aria-hidden="true"
            style={`left:${at(partner.at)};top:50%;background:${s.hex}`}
          />
          <input
            type="range"
            data-contrast
            aria-label={`contrast on ${partner.name}`}
            aria-valuetext={`${partner.ratio.toFixed(2)} to 1`}
            min="0"
            max="1000"
            step="1"
            value={String(Math.round(partner.at * 1000))}
            class="absolute inset-0 m-0 size-full cursor-pointer appearance-none bg-transparent opacity-0"
          />
        </div>
        <div aria-hidden="true" class="relative h-3.5 font-mono text-2xs text-muted-foreground">
          {partner.ticks.map((tick) => (
            <span
              class={cn('absolute -translate-x-1/2', tick.floor ? 'text-primary' : '')}
              style={`left:${at(tick.at)}`}
              safe
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>
      <RadioGroup label="value format" class="grid w-full grid-cols-2">
        {FORMATS.map((name) => (
          <RadioGroupItem name="slot-format" value={name} checked={name === p.format}>
            {name}
          </RadioGroupItem>
        ))}
      </RadioGroup>
      <div class="flex h-10 items-center gap-2 rounded-lg border border-input pr-1 pl-3 transition-[border-color,box-shadow] duration-150 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-4 has-[input:focus-visible]:ring-ring/35 has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20">
        <input
          data-value
          aria-label="value"
          aria-invalid="false"
          value={value}
          spellcheck="false"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          class="min-w-0 flex-1 bg-transparent font-mono text-code outline-none"
        />
        <Button
          variant="outline"
          size="icon-sm"
          class="group/copy"
          aria-label="copy the value"
          data-copy={value}
          data-copy-hold="1200"
        >
          <Icon node={Copy} class="group-data-copied/copy:hidden" />
          <Icon node={Check} class="hidden group-data-copied/copy:block" />
        </Button>
      </div>
      <p data-bad hidden class="-mt-1.5 text-xs text-destructive">
        Reads as #rrggbb or oklch(l c h)
      </p>
      <ul data-checks class="grid gap-1.5">
        <Checks s={s} />
      </ul>
      <div data-use class="grid gap-1">
        <Use s={s} panes={panes} />
      </div>
      <div data-picker-actions class="flex flex-wrap gap-1.5 empty:hidden">
        <PickerActions p={p} />
      </div>
    </div>
  )
}

export function MarkTile({ about }: { about: AboutView }) {
  return (
    <div
      class="grid size-20 flex-none place-items-center rounded-lg border forced-color-adjust-none [&_[data-slot=mark]]:h-9"
      style={`background:${about.background};--mark0:${about.marks[0]};--mark1:${about.marks[1]};--mark2:${about.marks[2]}`}
    >
      <Mark />
    </div>
  )
}

export function FileNote({ about }: { about: AboutView }) {
  return (
    <>
      Saved in{' '}
      <code translate="no" class="rounded-sm bg-muted px-1 font-mono text-soft-foreground" safe>
        {about.file}
      </code>
      {about.from ? (
        <>
          {', copied from '}
          <span class="font-medium text-soft-foreground" translate="no" safe>
            {about.from}
          </span>
        </>
      ) : null}
    </>
  )
}

export function Modes({ modes }: { modes: ModesView }) {
  return (
    <>
      <p class="text-sm text-soft-foreground" safe>
        {`Made in ${modes.made}.`}
      </p>
      <p class="text-xs text-muted-foreground" safe>
        {modes.own
          ? `Its ${modes.other} colors are its own${modes.tuned > 0 ? `, ${modes.tuned} of them tuned here` : ''}.`
          : modes.tuned > 0
            ? `Its ${modes.other} colors mirror the ${modes.made} ones, ${modes.tuned} of them tuned.`
            : `Its ${modes.other} colors mirror the ${modes.made} ones.`}
      </p>
      {modes.own || modes.tuned > 0 ? (
        <Button variant="outline" size="sm" data-follow-mirror class="justify-self-start">
          <Icon node={Blend} class="size-3.5" />
          Follow the mirror instead
        </Button>
      ) : null}
    </>
  )
}

export function PicturesBox({ about }: { about: AboutView }) {
  return about.pictures.length === 0 ? (
    <p class="text-xs text-muted-foreground">No pictures.</p>
  ) : (
    <>
      <label class="flex items-center gap-2 text-sm">
        <input type="checkbox" data-keep-pictures checked={about.keep} class="size-4 accent-primary" />
        <span safe>{`Keep its ${about.pictures.length === 1 ? 'picture' : `${about.pictures.length} pictures`}`}</span>
      </label>
      <div class={about.keep ? '' : 'opacity-50'}>
        <PictureList pictures={about.pictures} />
      </div>
    </>
  )
}

export function AboutPanel({ about, modes, link }: { about: AboutView; modes: ModesView; link?: JSX.Element }) {
  return (
    <TabsPanel id="builder-about" aria-labelledby="builder-tab-about" data-panel-body="about" selected={false}>
      {link ? link : null}
      <div class="grid gap-3 border-b border-border px-pane py-4">
        <SectionLabel icon={<Icon node={FileCode} />}>File</SectionLabel>
        <label for="builder-about-name" class="grid gap-1.5 text-sm">
          <span class="text-muted-foreground">Name</span>
          <Input
            id="builder-about-name"
            data-about-name
            value={about.name}
            maxlength="40"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            translate="no"
            class="h-9 font-mono text-sm"
          />
        </label>
        <p data-file-note class="text-xs text-muted-foreground">
          <FileNote about={about} />
        </p>
      </div>
      <div class="grid gap-3 border-b border-border px-pane py-4">
        <SectionLabel icon={<Icon node={Sparkles} />}>Mark</SectionLabel>
        <div data-mark-tile class="contents">
          <MarkTile about={about} />
        </div>
      </div>
      <div class="grid gap-2.5 border-b border-border px-pane py-4">
        <SectionLabel icon={<Icon node={Blend} />}>Modes</SectionLabel>
        <div data-modes class="grid gap-2.5">
          <Modes modes={modes} />
        </div>
      </div>
      <div class="grid gap-3 border-b border-border px-pane py-4">
        <SectionLabel icon={<Icon node={List} />}>Sources</SectionLabel>
        <label for="builder-subject" class="grid gap-1.5 text-sm">
          <span class="text-muted-foreground">Subject</span>
          <Input
            id="builder-subject"
            data-meta="subject"
            value={about.subject}
            aria-invalid={String(about.unread)}
            placeholder="vocaloid/hatsune-miku"
            maxlength="81"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            translate="no"
            class="h-9 font-mono text-sm"
          />
        </label>
      </div>
      <div class="grid gap-2.5 px-pane py-4">
        <SectionLabel icon={<Icon node={Image} />}>Pictures</SectionLabel>
        <div data-pictures class="grid gap-2.5">
          <PicturesBox about={about} />
        </div>
      </div>
    </TabsPanel>
  )
}

export function EditMode({ made, editing }: { made: Mode; editing: Mode }) {
  return (
    <ToggleGroup
      label="mode to edit"
      data-edit-modes
      class="flex h-7.5 min-w-0 flex-none items-center gap-0.5 rounded-full bg-(--fg)/8 p-0.5"
    >
      {(['dark', 'light'] as const).map((mode) => (
        <Toggle
          value={mode}
          pressed={mode === editing}
          aria-label={`edit the ${mode} colors${mode === made ? ', the mode it was made in' : ''}`}
          title={capitalize(mode === made ? `${mode}, the mode it was made in` : mode)}
          class={cn(
            MODE_CELL,
            'relative flex data-pressed:bg-(--cu) data-pressed:text-(--bg) data-pressed:opacity-100',
          )}
        >
          <Icon node={mode === 'dark' ? Moon : Sun} class="size-3.5" />
          <i data-made-dot data-on={mode === made ? '' : undefined} class="absolute top-0.5 right-1 h-1.5 w-0.75" />
        </Toggle>
      ))}
    </ToggleGroup>
  )
}

export function StatusText({ status }: { status: StatusView }) {
  return (
    <>
      <i class={cn('size-1.5 flex-none rounded-full', status.ok ? 'bg-success' : 'bg-warning')} />
      <span class="truncate">
        <PhraseText phrase={status.text} />
      </span>
    </>
  )
}
