import { escapeHtml } from '@kitajs/html'
import { ArrowLeft, BookOpen, ChevronDown, Compass, House, type IconNode, Paintbrush, RotateCw, Store } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { RowLink } from '@/components/ui/row'
import { DOCS_PATH } from '@/lib/docs'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH, MARKETPLACES_PATH } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { Eye } from './mark'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

interface Way {
  href: string
  label: string
  icon: IconNode
}

const WAYS: readonly Way[] = [
  { href: BROWSE_PATH, label: 'Browse Works', icon: Compass },
  { href: '/builder', label: 'Open Builder', icon: Paintbrush },
  { href: DOCS_PATH, label: 'Read Docs', icon: BookOpen },
]

const OTHER_WAYS: readonly Way[] = [
  { href: '/', label: 'Back Home', icon: House },
  { href: MARKETPLACES_PATH, label: 'Browse Marketplaces', icon: Store },
  { href: `${DOCS_PATH}/guide/quickstart`, label: 'Get Started', icon: BookOpen },
]

const AGAIN: Way = { href: '', label: 'Try Again', icon: RotateCw }

const MOUTH = 'missing-mouth'

const MENU = 'missing-ways'

const EYE = 'h-26 w-auto sm:h-44 lg:h-64'

function Face() {
  return (
    <div class="flex w-full max-w-240 items-center justify-between max-sm:max-w-84">
      <Eye class={EYE} />
      <span id={MOUTH} class="relative top-10 sm:top-16 lg:top-24">
        <PopoverTrigger
          popover={MENU}
          render={(props) => (
            <Button
              {...props}
              variant="ghost"
              size="face"
              aria-label="other places to go"
              class="group/mouth text-foreground"
            >
              <Icon
                node={ChevronDown}
                class="size-14 rotate-180 transition-transform duration-200 group-data-popup-open/mouth:rotate-0 motion-reduce:transition-none sm:size-24 lg:size-32"
              />
            </Button>
          )}
        />
      </span>
      <Eye class={`${EYE} -scale-x-100`} />
      <Popover
        id={MENU}
        variant="menu"
        label="other places to go"
        align="center"
        anchor={MOUTH}
        offset={4}
        inset="snug"
        class="w-60"
      >
        {OTHER_WAYS.map((way) => (
          <RowLink href={way.href} size="lg">
            <Icon node={way.icon} class="size-4 flex-none" />
            <span safe>{way.label}</span>
          </RowLink>
        ))}
      </Popover>
    </div>
  )
}

export function Missing({
  title,
  text,
  facts,
  current = '',
  back,
  again = false,
}: {
  title: string
  text: string
  facts: Facts
  current?: string
  back?: { href: string; label: string }
  again?: boolean
}) {
  const ways: readonly Way[] = [...(again ? [AGAIN] : []), ...(back ? [{ ...back, icon: ArrowLeft }] : []), ...WAYS]

  return (
    <div class="flex min-h-dvh flex-col">
      <SiteHeader current={current} facts={facts} />
      <main
        id="content"
        class="mx-auto grid w-[min(1280px,calc(100%-40px))] flex-1 grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-12 pt-6 pb-24 max-sm:gap-14"
      >
        <Face />
        <div class="grid justify-items-center gap-3 text-center">
          <h1 class="font-display text-display-xl font-black text-balance" safe>
            {title}
          </h1>
          <p class="max-w-[62ch] text-pretty text-soft-foreground" safe>
            {text}
          </p>
          <nav aria-label="where to go" class="flex flex-wrap justify-center gap-2.5 pt-3">
            {ways.map((way, at) => (
              <LinkButton href={way.href} variant={at === 0 ? 'default' : 'outline'} size="md">
                <Icon node={way.icon} />
                {escapeHtml(way.label)}
              </LinkButton>
            ))}
          </nav>
        </div>
      </main>
      <SiteFooter facts={facts} />
    </div>
  )
}
