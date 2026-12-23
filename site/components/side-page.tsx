import type { PropsWithChildren } from '@kitajs/html'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Facts } from '@/lib/facts'
import { cn } from '@/lib/utils'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

export const SIDE_GRID =
  'mx-auto grid w-[min(1600px,calc(100%-40px))] flex-1 grid-cols-[minmax(0,1fr)] content-start side:grid-cols-[var(--rail)_minmax(0,1fr)] side:content-stretch'

export const SIDE_SECTION = 'border-t pt-4 side:-mr-(--rim) side:-ml-(--bleed) side:pr-(--rim) side:pl-(--bleed)'

export const COUNT = 'font-mono text-sm font-normal tracking-normal text-muted-foreground tabular-nums'

export function SidePage({
  facts,
  current,
  foot,
  under,
  children,
}: PropsWithChildren<{ facts: Facts; current: string; foot?: string; under?: JSX.Element }>) {
  return (
    <div class="relative isolate flex min-h-dvh flex-col">
      {under ? under : null}
      <SiteHeader current={current} facts={facts} wide />
      {children}
      <SiteFooter facts={facts} current={foot} />
    </div>
  )
}

export function Side({
  label,
  head,
  class: className,
  children,
}: PropsWithChildren<{ label: string; head: JSX.Element; class?: string }>) {
  return (
    <aside
      aria-label={label}
      data-slot="side"
      class={cn(
        'flex min-w-0 flex-col gap-4 pt-5 side:-ml-(--bleed) side:gap-0 side:pt-7 app:sticky app:top-(--header) app:max-h-[calc(100dvh-var(--header))] app:self-start',
        className,
      )}
    >
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4 side:border-b side:pr-(--rim) side:pb-4 side:pl-(--bleed)">
        {head}
      </div>
      <ScrollArea
        corners="bottom"
        class="side-short:sticky side-short:top-(--header) side-short:max-h-[calc(100dvh-var(--header))] app:flex-1"
      >
        <div
          data-slot="side-list"
          class="grid grid-cols-[minmax(0,1fr)] content-start gap-4 side:min-h-0 side:flex-1 side:overflow-y-auto side:pt-4 side:pr-(--rim) side:pb-6 side:pl-(--bleed)"
        >
          {children}
        </div>
      </ScrollArea>
    </aside>
  )
}

export function SideMain({ class: className, children }: PropsWithChildren<{ class?: string }>) {
  return (
    <main
      id="content"
      class={cn(
        'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start pt-4 pb-24 side:hairline-left side:pt-7 side:pl-[calc(var(--main-inset)+1px)]',
        className,
      )}
    >
      {children}
    </main>
  )
}
