import type { Children, PropsWithChildren } from '@kitajs/html'
import { cn } from '@/lib/utils'

export interface Crumb {
  label: string
  href?: string
  named?: boolean
  safeIcon?: Children
}

export function Crumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav
      aria-label="breadcrumb"
      class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground"
    >
      {trail.map(({ label, href, named, safeIcon }, index) => (
        <>
          {index > 0 ? (
            <span aria-hidden="true" class="text-faint-foreground">
              /
            </span>
          ) : null}
          {safeIcon ? <span class="flex flex-none">{safeIcon}</span> : null}
          {href ? (
            <a
              href={href}
              translate={named ? 'no' : undefined}
              class="transition-colors hover:text-foreground [overflow-wrap:anywhere]"
              safe
            >
              {label}
            </a>
          ) : (
            <span
              aria-current="page"
              translate={named ? 'no' : undefined}
              class="text-soft-foreground [overflow-wrap:anywhere]"
              safe
            >
              {label}
            </span>
          )}
        </>
      ))}
    </nav>
  )
}

export function PageHead({
  trail,
  title,
  safeLede,
  class: className,
  children,
}: PropsWithChildren<{ trail?: Crumb[]; title: string; safeLede?: string; class?: string }>) {
  return (
    <header data-page-head class={cn('grid gap-3', className)}>
      {trail ? <Crumbs trail={trail} /> : null}
      <h1 class="font-display text-display-lg font-black text-balance" safe>
        {title}
      </h1>
      {safeLede ? (
        <p data-lede class="max-w-[62ch] text-pretty text-soft-foreground">
          {safeLede}
        </p>
      ) : null}
      {children}
    </header>
  )
}
