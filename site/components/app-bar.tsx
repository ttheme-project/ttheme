import type { PropsWithChildren } from '@kitajs/html'
import type { Facts } from '@/lib/facts'
import { BrandIcon, NewTab } from '@/lib/icons'
import { PROJECT_LINKS } from './site-footer'

export function AppBar({ facts, children }: PropsWithChildren<{ facts: Facts }>) {
  return (
    <footer class="flex flex-none flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border bg-glass px-5 py-1.5 text-xs text-muted-foreground backdrop-blur-[14px] backdrop-saturate-130 app:h-7 app:py-0">
      {children}
      <nav aria-label="project" class="hidden flex-wrap items-center gap-x-3.5 gap-y-1 app:flex">
        <span>MIT</span>
        <span class="font-mono" safe>
          {`v${facts.version}`}
        </span>
        {PROJECT_LINKS.map((link) => (
          <a
            href={link.href}
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            {link.brand ? <BrandIcon icon={link.brand} class="size-3 flex-none" /> : null}
            <span safe>{link.label}</span>
            <NewTab class="size-3 flex-none" />
          </a>
        ))}
      </nav>
    </footer>
  )
}
