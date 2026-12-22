import { escapeHtml } from '@kitajs/html'
import { BookOpen, ChevronDown, Compass, Paintbrush } from 'lucide'
import { Button } from '@/components/ui/button'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { RowLink } from '@/components/ui/row'
import { DOCS_PATH } from '@/lib/docs'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { Eye } from './mark'
import { PageHead } from './page-head'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

const FACE = 'missing-face'

const HOME = { href: '/', label: 'Back Home' }

const WAYS = 'missing-ways'

const PLACES = [
  { href: BROWSE_PATH, label: 'Browse Works', icon: Compass },
  { href: '/builder', label: 'Open Builder', icon: Paintbrush },
  { href: DOCS_PATH, label: 'Read Docs', icon: BookOpen },
] as const

function Face() {
  return (
    <>
      <div id={FACE} class="grid justify-items-center gap-2 pb-2">
        <div class="flex items-center gap-20">
          <Eye class="h-14 w-auto" />
          <Eye class="h-14 w-auto -scale-x-100" />
        </div>
        <PopoverTrigger
          popover={WAYS}
          render={(props) => (
            <Button
              {...props}
              variant="ghost"
              size="icon-lg"
              aria-label="where to go"
              class="group/mouth text-foreground"
            >
              <Icon
                node={ChevronDown}
                class="size-8 rotate-180 transition-transform duration-200 group-data-popup-open/mouth:rotate-0 motion-reduce:transition-none"
              />
            </Button>
          )}
        />
      </div>
      <Popover
        id={WAYS}
        variant="menu"
        label="where to go"
        align="center"
        side="top"
        anchor={FACE}
        offset={12}
        inset="snug"
        class="w-60"
      >
        {PLACES.map((place) => (
          <RowLink href={place.href} size="lg">
            <Icon node={place.icon} class="size-4 flex-none" />
            <span>{place.label}</span>
          </RowLink>
        ))}
      </Popover>
    </>
  )
}

export function Missing({
  title,
  text,
  facts,
  face = false,
  current = '',
  back = HOME,
}: {
  title: string
  text: string
  facts: Facts
  face?: boolean
  current?: string
  back?: { href: string; label: string }
}) {
  return (
    <div class="ground flex min-h-dvh flex-col">
      <SiteHeader current={current} facts={facts} />
      <main id="content" class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)] gap-5 pt-5">
        <div
          class={cn('grid gap-3 pt-8 pb-16', face ? 'justify-items-center pt-40 text-center' : 'justify-items-start')}
        >
          {face ? <Face /> : null}
          <PageHead title={title} safeLede={escapeHtml(text)} class={face ? 'justify-items-center' : undefined} />
          <a href={back.href} class="text-sm font-medium text-primary underline-offset-4 hover:underline" safe>
            {back.label}
          </a>
        </div>
      </main>
      <SiteFooter facts={facts} />
    </div>
  )
}
