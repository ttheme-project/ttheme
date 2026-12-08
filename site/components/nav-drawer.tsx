import type { Children } from '@kitajs/html'
import { ChevronDown, X } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Dialog, DialogClose } from '@/components/ui/dialog'
import { BROWSE_PATH, MARKETPLACES_PATH } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import type { MenuFacts } from '@/lib/menu'
import { makePath } from '@/lib/names'
import { capitalize, cn } from '@/lib/utils'
import { GitHubLink } from './github-link'
import { Mark } from './mark'
import { ModeSwitch } from './mode-switch'
import { BUILDER_DRAFTS, BUILDER_OPEN, BUILDER_START, MenuGo } from './site-menus'
import { WornLabel } from './site-search'
import { Wordmark } from './wordmark'

export const NAV_DRAWER = 'nav-drawer'

const SUB_LINK =
  'flex h-11 items-center rounded-sm text-base font-medium text-soft-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring'

function Section({
  label,
  href,
  current,
  go,
  children,
}: {
  label: string
  href: string
  current: string
  go: string
  children: Children
}) {
  return (
    <div class="relative">
      <a
        href={href}
        aria-current={href === current ? 'page' : undefined}
        class="absolute top-0 left-0 flex h-15 items-center rounded-sm font-display text-display-lg font-black text-soft-foreground underline decoration-transparent decoration-2 underline-offset-6 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-foreground aria-[current=page]:decoration-primary"
      >
        <span safe>{label}</span>
      </a>
      <Collapsible>
        <CollapsibleTrigger look="round" aria-label={`${label} menu`} class="my-2 ml-auto">
          <Icon
            node={ChevronDown}
            class="size-5 transition-transform duration-200 group-data-open/collapsible:rotate-180"
          />
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <ul class="grid pb-3">
            {children}
            <li class="flex h-11 items-center text-sm">
              <MenuGo href={href} label={go} />
            </li>
          </ul>
        </CollapsiblePanel>
      </Collapsible>
    </div>
  )
}

function SubLink({ href, children }: { href: string; children: Children }) {
  return (
    <li>
      <a href={href} class={SUB_LINK}>
        {children}
      </a>
    </li>
  )
}

export function NavDrawer({
  menu,
  current,
  stars,
  fixed,
}: {
  menu: MenuFacts
  current: string
  stars: number | null
  fixed: boolean
}) {
  return (
    <Dialog id={NAV_DRAWER} size="screen" aria-label="site menu">
      <div data-drawer-bar class="flex h-13 flex-none items-center justify-between gap-2.5 px-5">
        <a
          href="/"
          data-wordmark
          data-slot="lockup"
          translate="no"
          class={cn(
            'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
            fixed ? 'text-display-sm' : 'text-display-md',
          )}
        >
          <Mark />
          <Wordmark />
        </a>
        <div class="flex items-center gap-2.5">
          <LinkButton href={menu.quick.path} variant="main" size="md">
            Install
          </LinkButton>
          <DialogClose
            render={(props) => (
              <Button {...props} variant="outline" size="icon-md" aria-label="close menu">
                <Icon node={X} class="size-5" />
              </Button>
            )}
          />
        </div>
      </div>
      <div class="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto overscroll-contain scrollbar-gutter-stable px-5 pt-2 pb-5">
        <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
          <button
            type="button"
            data-drawer-search
            class="@container flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-full border border-border bg-card pr-4 pl-3.5 text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <WornLabel large />
          </button>
          <nav aria-label="site" class="grid">
            <Section label="Browse" href={BROWSE_PATH} current={current} go="Browse Works">
              {menu.places.map((place) => (
                <SubLink href={place.href}>
                  <span safe>{capitalize(place.label)}</span>
                </SubLink>
              ))}
              <SubLink href={MARKETPLACES_PATH}>Marketplaces</SubLink>
            </Section>
            <Section label="Builder" href="/builder" current={current} go="Open Builder">
              <SubLink href={makePath(null)}>Blank</SubLink>
              <SubLink href={BUILDER_START}>From a Palette</SubLink>
              <SubLink href={BUILDER_OPEN}>Open a Link, Code or File</SubLink>
              <SubLink href={BUILDER_DRAFTS}>Drafts</SubLink>
            </Section>
            <Section label="Docs" href="/docs" current={current} go="Read Docs">
              {menu.groups.flatMap((group) =>
                group.docs.map((doc) => (
                  <SubLink href={doc.path}>
                    <span safe>{doc.label}</span>
                  </SubLink>
                )),
              )}
            </Section>
          </nav>
        </div>
        <div class="mt-auto flex items-center gap-1.5 border-t border-border pt-4">
          <ModeSwitch large />
          <GitHubLink stars={stars} large />
        </div>
      </div>
    </Dialog>
  )
}
