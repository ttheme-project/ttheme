import { BookOpen, ChevronDown, Compass, Equal, Paintbrush } from 'lucide'
import { Button } from '@/components/ui/button'
import { DialogTrigger } from '@/components/ui/dialog'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { GitHubLink } from './github-link'
import { Mark, MOUTH_REST, MouthSpot } from './mark'
import { ModeSwitch } from './mode-switch'
import { NAV_DRAWER, NavDrawer } from './nav-drawer'
import { BrowseMenu, BuilderMenu, DocsMenu, type MenuKey, MENUS, NAV_ANCHOR } from './site-menus'
import { SiteSearch } from './site-search'
import { Wordmark } from './wordmark'

const NAV = [
  { key: 'browse', href: BROWSE_PATH, label: 'Browse', icon: Compass },
  { key: 'builder', href: '/builder', label: 'Builder', icon: Paintbrush },
  { key: 'docs', href: '/docs', label: 'Docs', icon: BookOpen },
] as const satisfies readonly { key: MenuKey; href: string; label: string; icon: typeof Compass }[]

const HEADER_EDGES = ['side', 'top'] as const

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
      data-site-header
      data-mouth={home ? '' : undefined}
      data-fixed={fixed}
      data-flush={wide}
      class="sticky top-0 z-10"
    >
      {HEADER_EDGES.map((edge) => (
        <div aria-hidden="true" data-header-edge={edge}>
          <i />
        </div>
      ))}
      <div data-header-row data-span={fixed ? 'full' : wide ? 'wide' : undefined}>
        <nav-notch style={home ? MOUTH_REST : undefined}>
          <a
            href="/"
            data-wordmark
            data-slot="lockup"
            translate="no"
            class="self-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Mark mouth={home} />
            {home ? <MouthSpot /> : null}
            <Wordmark class="header-short:sr-only header-tight:sr-only" />
          </a>
          <site-menus class="contents">
            <nav id={NAV_ANCHOR} aria-label="site" data-nav class="ml-5 flex items-stretch header-menu:hidden">
              {NAV.map((item) => (
                <span data-menu-item={MENUS[item.key]} class="group/item flex items-stretch">
                  <a
                    href={item.href}
                    data-nav-link
                    aria-current={item.href === current ? 'page' : undefined}
                    class="flex items-stretch pl-3.5 text-base font-medium whitespace-nowrap text-soft-foreground aria-[current=page]:text-foreground"
                  >
                    <span data-nav-label>
                      <Icon node={item.icon} class="mr-1.5 size-4 flex-none header-snug:hidden" />
                      {item.label}
                    </span>
                  </a>
                  <button
                    type="button"
                    popovertarget={MENUS[item.key]}
                    popovertargetaction="show"
                    data-menu-trigger
                    aria-label={`${item.label} menu`}
                    class="group/chevron grid h-8 place-items-center self-center rounded-md px-2 text-muted-foreground outline-none group-hover/item:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground"
                  >
                    <Icon
                      node={ChevronDown}
                      class="size-3 transition-transform duration-200 group-data-popup-open/chevron:rotate-180"
                    />
                  </button>
                </span>
              ))}
            </nav>
          </site-menus>
          <i aria-hidden="true" data-nav-tick />
        </nav-notch>
        <div data-tools>
          <i aria-hidden="true" data-tool-slash />
          <SiteSearch />
          <ModeSwitch />
        </div>
        <div data-header-end class="flex flex-none items-center gap-2.5">
          <GitHubLink id="github-mark-header" stars={stars} class="header-tight:hidden" />
          <DialogTrigger
            dialog={NAV_DRAWER}
            render={(props) => (
              <Button
                {...props}
                variant="ghost"
                size="icon-md"
                aria-label="menu"
                class="-mr-2.5 hidden text-foreground header-menu:inline-flex"
              >
                <Icon node={Equal} class="size-5.5" />
              </Button>
            )}
          />
        </div>
      </div>
      <BrowseMenu menu={facts.menu} />
      <BuilderMenu menu={facts.menu} />
      <DocsMenu menu={facts.menu} />
      <NavDrawer menu={facts.menu} current={current} stars={stars} />
    </header>
  )
}
