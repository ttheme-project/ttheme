import type { PropsWithChildren } from '@kitajs/html'
import { Check, TriangleAlert } from 'lucide'
import { Button } from '@/components/ui/button'
import type { Facts } from '@/lib/facts'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { AppBar } from './app-bar'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

type Props = PropsWithChildren<Omit<JSX.HtmlTag, 'class'> & { class?: string }>

const INSET = 'px-5 app:px-(--main-inset)'

export function WorkspacePage({
  current,
  facts,
  status,
  children,
}: PropsWithChildren<{ current: string; facts: Facts; status: JSX.Element }>) {
  return (
    <div class="flex min-h-dvh flex-col app:h-dvh app:overflow-hidden">
      <SiteHeader current={current} facts={facts} fixed />
      {children}
      <AppBar facts={facts}>{status}</AppBar>
      <SiteFooter facts={facts} current={current} class="app:hidden" />
    </div>
  )
}

export function WorkspaceSide({ head, class: className, children, ...props }: Props & { head: JSX.Element }) {
  return (
    <aside
      data-slot="workspace-side"
      class={cn(
        'flex min-w-0 flex-col border-b border-border [grid-area:side] app:min-h-0 app:overflow-hidden app:border-b-0 app:pr-px',
        className,
      )}
      {...props}
    >
      <div class="flex h-14 flex-none items-center border-b border-border px-5 app:pr-(--rim)">{head}</div>
      {children}
    </aside>
  )
}

export function WorkspaceBar({ class: className, children, ...props }: Props) {
  return (
    <section
      aria-label="palette"
      data-slot="workspace-bar"
      class={cn(
        'flex min-h-16 min-w-0 items-center justify-between gap-x-5 gap-y-3 pt-4 app:min-h-14 app:items-start app:pt-3',
        INSET,
        className,
      )}
      {...props}
    >
      {children}
    </section>
  )
}

export function WorkspaceTitle({ class: className, children, ...props }: Props) {
  return (
    <div class={cn('grid min-w-0 gap-1.5', className)} {...props}>
      {children}
    </div>
  )
}

export function TitleLine({ children }: PropsWithChildren) {
  return <div class="flex min-w-0 items-center gap-2.5">{children}</div>
}

export function TitleFacts({ class: className, children, ...props }: Props) {
  return (
    <div class={cn('flex min-w-0 flex-wrap items-center gap-1.5', className)} {...props}>
      {children}
    </div>
  )
}

export function WorkspaceStage({ class: className, children, ...props }: Props) {
  return (
    <div
      data-slot="workspace-stage"
      class={cn('flex min-w-0 flex-col gap-3.5 pt-3 pb-4 app:min-h-0 app:flex-1 app:pb-3', INSET, className)}
      {...props}
    >
      {children}
    </div>
  )
}

export function GateButton({ marks, ...props }: Omit<JSX.HtmlButtonTag, 'class'> & { marks: readonly boolean[] }) {
  const passed = marks.filter(Boolean).length
  const clear = passed === marks.length
  const label = `contrast checks, ${passed} of ${marks.length} pass`

  return (
    <Button variant="muted" size="chip" aria-label={label} data-verdict={clear ? 'ok' : 'warn'} {...props}>
      <b data-glyph aria-hidden="true">
        <Icon node={Check} class="text-success" />
        <Icon node={TriangleAlert} class="text-warning" />
      </b>
      <span safe>{`Contrast ${passed}/${marks.length}`}</span>
      <span aria-hidden="true" data-slot="gate-cells" class="max-[560px]:hidden bar-squeezed:hidden">
        {marks.map((ok) => (
          <i data-ok={ok ? '' : undefined} />
        ))}
      </span>
    </Button>
  )
}
