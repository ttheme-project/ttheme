import { escapeHtml, type PropsWithChildren } from '@kitajs/html'
import { Check, ChevronDown, Minus, X } from 'lucide'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Icon } from '@/lib/icons'
import type { GateLine } from '@/lib/view-types'
import { Judged, reading, ruleLabel } from './palette-parts'

export function Verdict({ ok }: { ok: boolean | null }) {
  return (
    <span
      data-slot="verdict"
      data-verdict={ok === null ? 'none' : ok ? 'ok' : 'warn'}
      class="inline-flex size-5 flex-none items-center justify-center rounded-full"
    >
      <b data-glyph aria-hidden="true">
        <Icon node={Check} class="size-3" />
        <Icon node={X} class="size-3" />
        <Icon node={Minus} class="size-3" />
      </b>
    </span>
  )
}

export function Group({ name, count, children }: PropsWithChildren<{ name: string; count: string }>) {
  return (
    <Collapsible open data-group={name} class="group/group border-b border-border">
      <CollapsibleTrigger class="flex h-10 items-center gap-2 px-pane text-2xs font-bold tracking-caps text-muted-foreground uppercase outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <span safe>{name}</span>
        <span
          class="inline-flex h-4.5 items-center rounded-sm border border-border px-1.5 font-mono font-medium tracking-normal normal-case"
          safe
        >
          {count}
        </span>
        <Icon
          node={ChevronDown}
          class="ml-auto size-3.5 -rotate-90 transition-transform group-data-open/group:rotate-0"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  )
}

const SWATCH_SIZE = { row: 'size-9 rounded-md', cell: 'size-6 rounded-sm', head: 'size-7 rounded-md' }

export function Swatch({ hex, size, miss }: { hex: string; size: 'row' | 'cell' | 'head'; miss?: boolean }) {
  return (
    <i
      data-slot="slot-swatch"
      data-size={size}
      data-verdict={miss === undefined ? undefined : miss ? 'warn' : 'ok'}
      class={`block ${SWATCH_SIZE[size]}`}
      style={`--swatch:${hex}`}
    >
      {miss === undefined ? null : <Judged />}
    </i>
  )
}

export function GateRows({ lines, names }: { lines: GateLine[]; names: string[] }) {
  return (
    <ul class="grid pb-2">
      {lines.map(({ rule, value, ok, slots }) => {
        const floor = Number.isNaN(value)
          ? 'n/a'
          : rule.min !== undefined
            ? ok
              ? `≥ ${rule.min}`
              : `under ${rule.min}`
            : ok
              ? `≤ ${rule.max}`
              : `over ${rule.max}`

        const named = [...new Set(slots)].map((slot) => names[slot] ?? '').join(', ')

        return (
          <li class="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 py-2 pr-3 pl-4">
            <Verdict ok={ok} />
            <span class="text-sm text-soft-foreground" safe>
              {ruleLabel(rule.label)}
            </span>
            <span class="inline-flex items-center gap-2">
              <code translate="no" class="font-mono text-xs tabular-nums" safe>
                {Number.isNaN(value) ? '—' : reading(value, rule.unit)}
              </code>
              <Badge variant={Number.isNaN(value) ? 'outline' : ok ? 'success' : 'warning'}>{escapeHtml(floor)}</Badge>
            </span>
            {slots.length > 0 ? (
              <button
                type="button"
                data-slot-open={String(slots[0])}
                class="col-span-2 col-start-2 justify-self-start rounded-sm text-xs font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                safe
              >
                {`${named} →`}
              </button>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
