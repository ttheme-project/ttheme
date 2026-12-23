import { escapeHtml, type PropsWithChildren } from '@kitajs/html'
import { Check } from 'lucide'
import { ScrollArea } from '@/components/ui/scroll-area'
import { luminance } from '@/lib/gate'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import type { GateLine } from '@/lib/view-types'
import { slotLabel } from '../../src/core/slots.ts'
import { Judged, reading, ruleLabel } from './palette-parts'

export function WorkspaceDetails({ class: className, children }: PropsWithChildren<{ class?: string }>) {
  return (
    <aside
      aria-label="details"
      data-slot="workspace-details"
      class={cn(
        'min-w-0 border-border [grid-area:details] app:hidden beside:flex beside:min-h-0 beside:flex-col beside:border-l',
        className,
      )}
    >
      <ScrollArea corners="bottom" class="beside:flex-1">
        <div class="beside:min-h-0 beside:flex-1 beside:overflow-y-auto beside:overscroll-contain">{children}</div>
      </ScrollArea>
    </aside>
  )
}

export function DetailSection({
  name,
  aside,
  first = false,
  children,
}: PropsWithChildren<{ name: string; aside?: JSX.Element; first?: boolean }>) {
  return (
    <section
      class={cn(
        'grid grid-cols-[minmax(0,1fr)] gap-2.5 border-t px-5 py-3.5',
        first && 'beside:border-t-0 beside:pt-4',
      )}
    >
      <p class="flex items-baseline justify-between gap-3 text-2xs font-bold tracking-caps text-muted-foreground uppercase">
        <span safe>{name}</span>
        {aside ? <span class="text-xs font-medium tracking-normal normal-case">{aside}</span> : null}
      </p>
      {children}
    </section>
  )
}

type Action = 'copy' | 'edit'

const NAMED = 2

function pressing(action: Action, slot: number, hex: string) {
  return action === 'copy' ? { 'data-copy': hex, 'data-copy-hold': '1200' } : { 'data-slot-open': String(slot) }
}

export function ColorRow({ slot, hex, miss, action }: { slot: number; hex: string; miss: boolean; action: Action }) {
  return (
    <button
      type="button"
      {...pressing(action, slot, hex)}
      class="group/copy -mx-1.5 flex h-7.5 items-center gap-2.5 rounded-lg px-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
    >
      <i
        data-slot="slot-swatch"
        data-size="cell"
        data-verdict={miss ? 'warn' : undefined}
        class="block size-6 rounded-md"
        style={`--swatch:${hex}`}
      >
        {miss ? <Judged /> : null}
      </i>
      <span class="flex-1 text-soft-foreground">
        <span class="sr-only">{action} </span>
        {escapeHtml(slotLabel(slot).name)}
        {miss ? <span class="sr-only">, fails a contrast check</span> : null}
      </span>
      <code translate="no" class="font-mono text-xs text-muted-foreground group-data-copied/copy:hidden" safe>
        {hex}
      </code>
      <Icon node={Check} class="hidden size-3.5 text-success group-data-copied/copy:block" />
    </button>
  )
}

export function ColorCell({ slot, hex, miss, action }: { slot: number; hex: string; miss: boolean; action: Action }) {
  return (
    <button
      type="button"
      {...pressing(action, slot, hex)}
      class="group/copy rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-[translate] motion-safe:hover:-translate-y-px"
    >
      <i
        data-slot="slot-swatch"
        data-size="cell"
        data-verdict={miss ? 'warn' : undefined}
        class={cn(
          'grid h-7 w-full place-items-center rounded-md',
          luminance(hex) > 0.3 ? 'text-[#0b0d12]' : 'text-[#f1f2f4]',
        )}
        style={`--swatch:${hex}`}
      >
        {miss ? <Judged /> : null}
        <Icon node={Check} class="hidden size-3.5 group-data-copied/copy:block" />
      </i>
      <span class="sr-only">
        {action} {escapeHtml(slotLabel(slot).name)}{' '}
        <span translate="no" safe>
          {hex}
        </span>
        {miss ? ', fails a contrast check' : ''}
      </span>
    </button>
  )
}

export function DetailColors({
  colors,
  missed,
  action,
}: {
  colors: readonly string[]
  missed: ReadonlySet<number>
  action: Action
}) {
  return (
    <>
      <div data-detail-base class="grid grid-cols-[minmax(0,1fr)]">
        {colors.slice(0, 4).map((hex, slot) => (
          <ColorRow slot={slot} hex={hex} miss={missed.has(slot)} action={action} />
        ))}
      </div>
      <div data-detail-ansi class="grid grid-cols-8 gap-1">
        {colors.slice(4).map((hex, at) => (
          <ColorCell slot={at + 4} hex={hex} miss={missed.has(at + 4)} action={action} />
        ))}
      </div>
    </>
  )
}

function shortfall({ rule }: GateLine): string {
  return rule.min === undefined ? `over ${rule.max}` : `under ${rule.min}`
}

function namesOf(slots: readonly number[]): string {
  const names = [...new Set(slots)].map((slot) => slotLabel(slot).name)
  const rest = names.length - NAMED

  return `${names.slice(0, NAMED).join(', ')}${rest > 0 ? ` and ${rest} more` : ''} →`
}

export function CheckRow({ line }: { line: GateLine }) {
  const { rule, value, ok, slots } = line
  const measured = Number.isFinite(value)
  const [first] = slots

  return (
    <li class="grid min-h-6.75 grid-cols-[0.875rem_minmax(0,1fr)_auto] items-center gap-x-2 text-xs">
      <span
        data-verdict={ok ? 'ok' : 'warn'}
        class="grid size-3.5 place-items-center text-success data-[verdict=warn]:text-warning [&_svg]:size-3.5"
      >
        <Judged />
      </span>
      <span class="text-pretty text-soft-foreground">
        {escapeHtml(ruleLabel(rule.label))}
        <span class="sr-only">{ok ? ', passes' : ', fails'}</span>
      </span>
      <code
        translate="no"
        class={cn('font-mono text-xs tabular-nums', ok ? 'text-muted-foreground' : 'text-warning')}
        safe
      >
        {measured ? reading(value, rule.unit) : '—'}
      </code>
      {ok ? null : (
        <span class="col-span-2 col-start-2 flex flex-wrap items-baseline gap-x-2 pb-1.5 text-warning">
          <span safe>{shortfall(line)}</span>
          {first === undefined ? null : (
            <button
              type="button"
              data-slot-open={String(first)}
              class="rounded-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              safe
            >
              {namesOf(slots)}
            </button>
          )}
        </span>
      )}
    </li>
  )
}

export function DetailChecks({ lines }: { lines: readonly GateLine[] }) {
  return (
    <ul data-detail-checks class="grid grid-cols-[minmax(0,1fr)]">
      {lines.map((line) => (
        <CheckRow line={line} />
      ))}
    </ul>
  )
}

export function passText(lines: readonly GateLine[]): string {
  return `${lines.filter((line) => line.ok).length} of ${lines.length} pass`
}
