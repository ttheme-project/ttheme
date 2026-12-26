import { escapeHtml } from '@kitajs/html'
import { Check, Copy, FileCode } from 'lucide'
import { Button } from '@/components/ui/button'
import type { TomlLine, TomlView } from '@/lib/builder-view'
import { highlightHtml } from '@/lib/highlight'
import { Icon } from '@/lib/icons'
import { capitalize } from '@/lib/utils'
import { slotLabel } from '../../src/core/slots.ts'

const CODE = 'min-w-0 flex-1 break-all whitespace-pre-wrap'

export function TomlHead({ view }: { view: TomlView }) {
  return (
    <>
      <Icon node={FileCode} class="size-3.5 flex-none text-muted-foreground" />
      <b translate="no" class="min-w-0 flex-1 truncate font-mono text-xs" safe>
        {view.file}
      </b>
      <Button
        variant="outline"
        size="sm"
        class="group/copy"
        data-copy={view.text}
        data-copy-hold="1400"
        data-copy-status="Copied"
        disabled={view.text === ''}
      >
        <Icon node={Copy} class="group-data-copied/copy:hidden" />
        <Icon node={Check} class="hidden group-data-copied/copy:block" />
        Copy
      </Button>
    </>
  )
}

export function TomlRow({ line, number }: { line: TomlLine; number: number }) {
  const { text, mark } = line
  const at = mark ? text.indexOf(`"${mark.hex}"`) : text.length
  const safeLead = highlightHtml('toml', text.slice(0, at))
  const safeRest = highlightHtml('toml', text.slice(at))

  const gutter = (
    <span aria-hidden="true" class="w-7 flex-none pr-2 text-right text-faint-foreground select-none">
      {number}
    </span>
  )

  if (!mark) {
    return (
      <li class="flex">
        {gutter}
        <code translate="no" class={CODE}>
          {text ? safeLead : ' '}
        </code>
      </li>
    )
  }

  return (
    <li class="flex">
      {gutter}
      <button
        type="button"
        data-slot-open={String(mark.slot)}
        data-toml-mode={mark.mode}
        data-open={mark.open ? '' : undefined}
        class="flex min-w-0 flex-1 rounded-sm text-left outline-none hover:bg-muted focus-visible:inset-ring-2 focus-visible:inset-ring-ring data-open:bg-muted"
      >
        <span class="sr-only">{escapeHtml(`edit ${slotLabel(mark.slot).name.toLowerCase()}`)} </span>
        <code translate="no" class={CODE}>
          {safeLead}
          <i
            aria-hidden="true"
            data-miss={mark.miss ? '' : undefined}
            class="mr-1 inline-block size-2 rounded-xs ring-1 ring-border forced-color-adjust-none data-miss:ring-2 data-miss:ring-warning"
            style={`background:${mark.hex}`}
          />
          {safeRest}
        </code>
        {mark.miss ? <span class="sr-only">, fails a contrast check</span> : null}
      </button>
    </li>
  )
}

export function TomlProblem({ text }: { text: string }) {
  return (
    <li class="px-4 py-2 font-sans text-xs text-destructive" safe>
      {capitalize(text)}
    </li>
  )
}

export function TomlFoot({ view }: { view: TomlView }) {
  return (
    <>
      <p>Click a color to edit</p>
      {view.others.length > 0 ? (
        <p class="truncate">
          Copy also takes:{' '}
          <span translate="no" class="font-mono" safe>
            {view.others.join(', ')}
          </span>
        </p>
      ) : null}
      {view.left.length > 0 ? (
        <p class="truncate">
          Left out until their problems are fixed:{' '}
          <span translate="no" class="font-mono" safe>
            {view.left.join(', ')}
          </span>
        </p>
      ) : null}
    </>
  )
}
