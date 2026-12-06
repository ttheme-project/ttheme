import { BookOpen, ChevronDown, Compass, Equal, Paintbrush } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import { DialogTrigger } from '@/components/ui/dialog'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'
import { GitHubLink } from './github-link'
import { HeaderBar } from './header-bar'
import { Mark, MouthSpot } from './mark'
import { NAV_DRAWER, NavDrawer } from './nav-drawer'
import { BrowseMenu, BuilderMenu, DocsMenu, MENUS, type MenuKey, NAV_ANCHOR } from './site-menus'
import { SiteSearch } from './site-search'
import { Wordmark } from './wordmark'

const NAV = [
  { key: 'browse', href: BROWSE_PATH, label: 'Browse', icon: Compass },
  { key: 'builder', href: '/builder', label: 'Builder', icon: Paintbrush },
  { key: 'docs', href: '/docs', label: 'Docs', icon: BookOpen },
] as const satisfies readonly { key: MenuKey; href: string; label: string; icon: typeof Compass }[]

const ITEM =
  'rounded-sm px-3 text-sm leading-15 font-medium whitespace-nowrap text-soft-foreground underline decoration-transparent decoration-2 underline-offset-4 aria-[current=page]:text-foreground aria-[current=page]:decoration-primary'

export function SiteHeader({
  current,
  facts,
  fixed = false,
  wide = false,
}: {
  current: string
  facts: Facts
  fixed?: boolean
  wide?: boolean
}) {
  const stars = facts.repo?.stars ?? null
  const home = !NAV.some((item) => item.href === current)

  return (
    <header
      data-sticky
      data-site-header
      data-mouth={home ? '' : undefined}
      data-fixed={fixed}
      class="sticky z-10 before:absolute before:inset-0 before:-z-1 before:border-b before:border-border before:bg-glass before:backdrop-blur-[14px] before:backdrop-saturate-130"
    >
      <div
        class={cn(
          'relative mx-auto flex min-h-15 flex-wrap items-stretch justify-between gap-x-4',
          fixed ? 'w-full px-5' : wide ? 'w-[min(1600px,calc(100%-40px))]' : 'w-[min(1280px,calc(100%-40px))]',
        )}
      >
        <div class="flex flex-wrap items-stretch gap-x-3">
          <a
            href="/"
            data-wordmark
            data-slot="lockup"
            translate="no"
            class={cn(
              'self-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
              fixed ? 'text-display-sm' : 'text-display-md',
            )}
          >
            <Mark mouth={home} />
            {home ? <MouthSpot /> : null}
            <Wordmark />
          </a>
          <site-menus class="contents">
            <nav id={NAV_ANCHOR} aria-label="site" data-glide class="flex flex-wrap items-stretch header-menu:hidden">
              {NAV.map((item) => (
                <span data-menu-item={MENUS[item.key]} class="group/item flex items-stretch">
                  <a
                    href={item.href}
                    aria-current={item.href === current ? 'page' : undefined}
                    class={cn(ITEM, 'header-wide:pr-0')}
                  >
                    <Icon node={item.icon} class="mr-1.5 inline-block size-4 align-middle" />
                    <span>{item.label}</span>
                  </a>
                  <button
                    type="button"
                    popovertarget={MENUS[item.key]}
                    popovertargetaction="show"
                    data-menu-trigger
                    aria-label={`${item.label} menu`}
                    class="group/chevron hidden h-8 cursor-pointer place-items-center self-center rounded-md px-2 text-muted-foreground outline-none group-hover/item:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground header-wide:grid"
                  >
                    <Icon
                      node={ChevronDown}
                      class="size-3.5 transition-transform duration-200 group-data-popup-open/chevron:rotate-180"
                    />
                  </button>
                </span>
              ))}
            </nav>
          </site-menus>
        </div>
        <div class="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 header-search:flex-none header-menu:gap-2.5">
          <SiteSearch />
          <LinkButton
            href={facts.menu.quick.path}
            variant="main"
            size="md"
            data-install
            class="hidden self-center header-menu:inline-flex"
          >
            Install
          </LinkButton>
          <DialogTrigger
            dialog={NAV_DRAWER}
            render={(props) => (
              <Button
                {...props}
                variant="glass"
                size="icon-md"
                aria-label="menu"
                class="hidden self-center header-menu:inline-flex"
              >
                <Icon node={Equal} class="size-5" />
              </Button>
            )}
          />
        </div>
        <div
          data-site-toolbar
          class="my-2.5 hidden flex-wrap items-center justify-end gap-2.5 self-center header-wide:flex"
        >
          <HeaderBar />
          <GitHubLink stars={stars} />
        </div>
      </div>
      <BrowseMenu menu={facts.menu} />
      <BuilderMenu menu={facts.menu} />
      <DocsMenu menu={facts.menu} />
      <NavDrawer menu={facts.menu} current={current} stars={stars} fixed={fixed} />
    </header>
  )
}
