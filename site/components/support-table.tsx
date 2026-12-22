import { cva } from 'class-variance-authority'
import { Check, type IconNode, Info, X } from 'lucide'
import { HeadingAnchor } from '@/components/heading-anchor'
import { TerminalName } from '@/components/terminal-list'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Icon } from '@/lib/icons'
import { renderInline } from '@/lib/markdown'
import { noteOf, SUPPORT_GROUPS, SUPPORT_LABELS, SUPPORT_MARKS, type SupportGroup } from '@/lib/support'
import { type Support, TERMINALS } from '../../src/core/terminals.ts'

type Mark = Support['mark']

const WAVE: IconNode = [['path', { d: 'M4 14c2.5-5 5.5-5 8-2s5.5 3 8-2' }]]

const ICONS: Record<Mark, IconNode> = { '✓': Check, '△': WAVE, '✗': X }

const markVariants = cva('inline-flex h-6.5 min-w-6.5 items-center justify-center gap-1 rounded-lg', {
  variants: {
    mark: {
      '✓': 'bg-success/16 text-success',
      '△': 'bg-warning/18 text-warning',
      '✗': 'bg-muted text-muted-foreground',
    } satisfies Record<Mark, string>,
  },
})

const NAMES = new RegExp(`\\b(?:${TERMINALS.map((terminal) => RegExp.escape(terminal.name)).join('|')})\\b`, 'g')

function namesKept(safeText: string): string {
  return safeText
    .split(/(<code[\s\S]*?<\/code>)/)
    .map((part, at) => (at % 2 === 1 ? part : part.replace(NAMES, '<span translate="no">$&</span>')))
    .join('')
}

function SupportMark({ mark, from }: { mark: Mark; from?: string | undefined }) {
  return (
    <span data-mark={from ? 'from' : 'plain'} class={markVariants({ mark })}>
      <Icon node={ICONS[mark]} class="size-3.5 stroke-3" />
      {from ? (
        <span data-from class="font-mono text-2xs font-medium" translate="no" safe>
          {`${from}+`}
        </span>
      ) : null}
    </span>
  )
}

function SupportCell({ id, name, support }: { id: string; name: string; support: Support }) {
  const label = SUPPORT_LABELS[support.mark]
  const note = noteOf(name, support)
  const more = 'note' in support && support.note !== undefined
  const from = 'from' in support ? support.from : undefined

  if (!note)
    return (
      <>
        <SupportMark mark={support.mark} />
        <span class="sr-only" safe>
          {label}
        </span>
      </>
    )

  const safeNote = namesKept(renderInline(note))

  return (
    <>
      <PopoverTrigger
        popover={id}
        openOnHover
        delay={100}
        render={(props) => (
          <button
            {...props}
            type="button"
            class="relative inline-flex cursor-pointer items-center gap-1.25 rounded-lg align-middle outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <SupportMark mark={support.mark} from={from} />
            <span class="sr-only" safe>
              {label}
            </span>
            <span data-noted={from ? (more ? 'both' : 'version') : 'more'} class="text-muted-foreground">
              <Icon node={Info} class="size-3" />
            </span>
          </button>
        )}
      />
      <Popover id={id} variant="note" align="start" label={label}>
        {safeNote}
      </Popover>
    </>
  )
}

function SupportTable({ group, icons }: { group: SupportGroup; icons: Readonly<Record<string, string>> }) {
  return (
    <section data-slot="support">
      <h2 id={group.id}>
        <HeadingAnchor id={group.id}>
          <span safe>{group.title}</span>
        </HeadingAnchor>
      </h2>
      <ScrollArea axis="x">
        <div data-scroll>
          <table aria-labelledby={group.id} style={`--features: ${group.features.length}`}>
            <thead>
              <tr>
                <th scope="col" data-title={group.title}>
                  <span class="sr-only">Terminal</span>
                </th>
                {group.features.map((feature) => (
                  <th scope="col">
                    <span data-name safe>
                      {feature.name}
                    </span>
                    <span data-short aria-hidden="true">
                      <span safe>{feature.short[0]}</span>
                      {feature.short[1] ? <span safe>{feature.short[1]}</span> : null}
                    </span>
                    <span data-about safe>
                      {feature.about}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.terminals.map((terminal) => (
                <tr>
                  <th scope="row">
                    <TerminalName
                      name={terminal.name}
                      url={terminal.url}
                      src={Object.hasOwn(icons, terminal.id) ? icons[terminal.id] : undefined}
                    />
                  </th>
                  {group.features.map((feature) => (
                    <td>
                      <SupportCell
                        id={`support-${terminal.id}-${feature.id}`}
                        name={terminal.name}
                        support={terminal.support[feature.id]}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ScrollArea>
    </section>
  )
}

function SupportLegend() {
  return (
    <div class="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-soft-foreground">
      {SUPPORT_MARKS.map((mark) => (
        <span class="inline-flex items-center gap-2">
          <SupportMark mark={mark} />
          <span safe>{SUPPORT_LABELS[mark]}</span>
        </span>
      ))}
    </div>
  )
}

export function SupportTables({ icons }: { icons: Readonly<Record<string, string>> }) {
  return (
    <>
      {SUPPORT_GROUPS.map((group) => (
        <SupportTable group={group} icons={icons} />
      ))}
      <SupportLegend />
    </>
  )
}
