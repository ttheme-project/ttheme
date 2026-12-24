import type { Children } from '@kitajs/html'
import { ArrowRight, History, type IconNode, Image, Link, Sprout } from 'lucide'
import { Badge } from '@/components/ui/badge'
import { LinkButton } from '@/components/ui/button'
import { MeltCard, MeltLink } from '@/components/ui/melt-card'
import { Popover } from '@/components/ui/popover'
import { BROWSE_PATH, initOf, MARKETPLACES_PATH } from '@/lib/gallery'
import { Icon, NewTab } from '@/lib/icons'
import type { MenuArt, MenuDoc, MenuFacts, MenuPlace, MenuWork } from '@/lib/menu'
import { makePath } from '@/lib/names'
import { capitalize, cn } from '@/lib/utils'
import { focusOf, WORN_FACETS } from '@/lib/works'
import { AnsiStrip } from './ansi-strip'
import { CommandRow } from './command-row'
import { DocGroupIcon } from './doc-group-icon'
import { DocIconTile } from './doc-icon'
import { Mark } from './mark'
import { PaletteMark } from './palette-mark'
import { WorkArt } from './work-art'

export const NAV_ANCHOR = 'site-nav'

export const MENUS = { browse: 'menu-browse', builder: 'menu-builder', docs: 'menu-docs' } as const

export type MenuKey = keyof typeof MENUS

export const BUILDER_PICTURE = '/builder#builder-picture'

export const BUILDER_START = '/builder#builder-start'

export const BUILDER_OPEN = '/builder#builder-open'

export const BUILDER_DRAFTS = '/builder#builder-drafts'

const ROW =
  'group/row lit flex min-w-0 items-center gap-3.5 rounded-lg border-y-2 border-transparent p-2.5 outline-none hover:before:opacity-100 focus-visible:before:opacity-100 focus-visible:inset-ring-2 focus-visible:inset-ring-ring'

const HEAD = 'px-2.5 pt-2 pb-1 text-2xs font-bold tracking-caps text-muted-foreground uppercase'

const TILE = 'relative grid size-15 flex-none place-items-center overflow-hidden rounded-lg'

const BODY = 'relative grid min-w-0 gap-1 px-4.5 pb-4'

const CORNER = 'absolute top-3.5 left-3.5'

const NAME = 'truncate font-display text-display-sm font-black'

const STRIPES = 'absolute inset-x-0 top-0 -z-10 h-[84%]'

export function MenuGo({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      class="group/go inline-flex items-center gap-1.5 rounded-sm font-semibold text-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span safe>{label}</span>
      <Icon node={ArrowRight} class="size-4 transition-transform duration-150 group-hover/go:translate-x-0.5" />
    </a>
  )
}

function MenuFoot({ href, label, children }: { href: string; label: string; children: Children }) {
  return (
    <div data-dock-foot class="text-sm text-muted-foreground">
      <div class="flex min-h-9 min-w-0 items-center">{children}</div>
      <a href={href} data-dock-go class="group/go">
        <span safe>{label}</span>
        <Icon node={ArrowRight} class="size-4 transition-transform duration-150 group-hover/go:translate-x-0.5" />
      </a>
    </div>
  )
}

function Text({ title, children }: { title: string; children?: Children }) {
  return (
    <span class="grid min-w-0 gap-0.5">
      <span class="truncate text-base leading-snug font-semibold text-foreground" safe>
        {title}
      </span>
      {children ? (
        <span class="truncate text-sm text-muted-foreground transition-colors group-hover/row:text-soft-foreground group-focus-visible/row:text-soft-foreground">
          {children}
        </span>
      ) : null}
    </span>
  )
}

function Cover({ art }: { art: MenuArt }) {
  return <WorkArt art={art.art} facets={art.facets} sizes="60px" class={TILE} />
}

export function InUseCard({
  work,
  href,
  ready = false,
  held = true,
}: {
  work: MenuWork | null
  href: string
  ready?: boolean
  held?: boolean
}) {
  return (
    <MeltLink
      size="feature"
      href={href}
      data-in-use
      data-work={work?.id ?? ''}
      data-ready={ready ? '' : undefined}
      data-held={held ? '' : undefined}
    >
      <WorkArt
        art={work?.art ?? null}
        facets={WORN_FACETS}
        focus={work ? focusOf(work.id) : null}
        sizes="228px"
        melt
        class="absolute inset-x-0 top-0 -z-10 h-[86%]"
      />
      <Badge variant="glass" class={CORNER}>
        In use
      </Badge>
      <span class={BODY}>
        <span class="flex min-w-0 items-center gap-2 text-sm">
          <PaletteMark />
          <span translate="no" class="min-w-0 truncate font-display font-extrabold after:content-(--wear-name)" />
        </span>
        <span data-in-use-work translate={work ? 'no' : undefined} class={NAME} safe>
          {work?.name ?? 'Originals'}
        </span>
        {work?.native ? (
          <span
            data-in-use-work
            class="truncate font-display text-xs font-extrabold text-soft-foreground"
            lang={work.lang ?? undefined}
            translate="no"
            safe
          >
            {work.native}
          </span>
        ) : null}
      </span>
    </MeltLink>
  )
}

function PlaceRow({ place }: { place: MenuPlace }) {
  return (
    <li
      class={`${ROW} has-[>a:focus-visible]:before:opacity-100 has-[>a:focus-visible]:inset-ring-2 has-[>a:focus-visible]:inset-ring-ring`}
    >
      <a href={place.href} class="flex min-w-0 flex-1 items-center gap-3.5 outline-none">
        <Cover art={place.cover} />
        <Text title={capitalize(place.label)} />
      </a>
      {place.genres.length > 0 ? (
        <span class="flex flex-none flex-col items-end gap-1.5">
          {place.genres.map((genre) => (
            <LinkButton variant="outline" size="chip" href={genre.href}>
              <span safe>{capitalize(genre.label)}</span>
            </LinkButton>
          ))}
        </span>
      ) : null}
    </li>
  )
}

function MarketsRow({ markets }: { markets: MenuFacts['markets'] }) {
  return (
    <li>
      <a href={MARKETPLACES_PATH} class={ROW}>
        <span aria-hidden="true" class={`${TILE} grid-cols-2 gap-px bg-border`}>
          {markets.covers.map((cover) => (
            <WorkArt art={cover.art} facets={cover.facets} sizes="30px" class="relative size-full" />
          ))}
        </span>
        <Text title="Marketplaces">
          <span translate="no" safe>
            {markets.ids.join(', ')}
          </span>
        </Text>
      </a>
    </li>
  )
}

export function BrowseMenu({ menu }: { menu: MenuFacts }) {
  return (
    <Popover
      id={MENUS.browse}
      variant="dock"
      dock="start"
      anchor={NAV_ANCHOR}
      label="browse"
      foot={
        <MenuFoot href={BROWSE_PATH} label="Browse Works">
          <span>Palettes of your favorite characters</span>
        </MenuFoot>
      }
    >
      <div class="flex gap-2.5 p-2.5">
        <div data-feature="browse" class="contents">
          <InUseCard work={menu.inUse} href={menu.inUse?.path ?? BROWSE_PATH} />
        </div>
        <ul class="grid min-w-0 flex-1 content-start">
          {menu.places.map((place) => (
            <PlaceRow place={place} />
          ))}
          <MarketsRow markets={menu.markets} />
        </ul>
      </div>
    </Popover>
  )
}

export function BuilderCard() {
  return (
    <MeltLink size="feature" href="/builder">
      <span data-slot="stripes" data-melt aria-hidden="true" class={STRIPES} />
      <Badge variant="glass" class={CORNER}>
        Start
      </Badge>
      <span class={BODY}>
        <span class={NAME}>Palette Builder</span>
        <span class="text-sm text-soft-foreground">Tune twenty colors, checked as you go</span>
      </span>
    </MeltLink>
  )
}

export function DraftCard({
  name,
  colors,
  when,
  href,
}: {
  name: string
  colors: readonly string[]
  when: string
  href: string
}) {
  const slots = colors.map((color, at) => `${at < 4 ? ['--bg', '--fg', '--cu', '--se'][at] : `--a${at - 4}`}:${color}`)

  return (
    <MeltLink size="feature" href={href} style={slots.join(';')}>
      <span data-slot="stripes" data-melt aria-hidden="true" class={STRIPES} />
      <Badge variant="glass" class={CORNER}>
        Draft
      </Badge>
      <span class={BODY}>
        <span translate="no" class={NAME} safe>
          {name}
        </span>
        <span class="text-sm text-soft-foreground" safe>
          {when}
        </span>
      </span>
    </MeltLink>
  )
}

function ToolRow({
  href,
  visual,
  title,
  children,
}: {
  href: string
  visual: JSX.Element
  title: string
  children: Children
}) {
  return (
    <li>
      <a href={href} class={ROW}>
        {visual}
        <Text title={title}>{children}</Text>
      </a>
    </li>
  )
}

function Tinted({ icon, tone }: { icon: IconNode; tone: string }) {
  return (
    <span aria-hidden="true" class={`${TILE} ${tone}`}>
      <Icon node={icon} class="size-6.5" />
    </span>
  )
}

export function BuilderMenu({ menu }: { menu: MenuFacts }) {
  return (
    <Popover
      id={MENUS.builder}
      variant="dock"
      dock="start"
      anchor={NAV_ANCHOR}
      label="builder"
      foot={
        <MenuFoot href="/builder" label="Open Builder">
          <span>
            Share it as a link, install it with{' '}
            <code translate="no" class="font-mono text-code text-foreground">
              ttheme add
            </code>
          </span>
        </MenuFoot>
      }
    >
      <div class="flex gap-2.5 p-2.5">
        <div data-feature="builder" class="contents">
          <BuilderCard />
        </div>
        <ul class="grid min-w-0 flex-1 content-start">
          <ToolRow href={makePath(null)} visual={<Tinted icon={Sprout} tone="text-(--a2)" />} title="Blank">
            Twenty colors from a few seeds
          </ToolRow>
          <ToolRow href={BUILDER_PICTURE} visual={<Tinted icon={Image} tone="text-(--a5)" />} title="From a Picture">
            The colors of a character you like
          </ToolRow>
          <ToolRow
            href={BUILDER_START}
            visual={
              <span aria-hidden="true" class={`${TILE} content-center gap-1.5 px-2.5`}>
                {menu.strips.map((strip) => (
                  <AnsiStrip style={strip} size="menu" />
                ))}
              </span>
            }
            title="From a Palette"
          >
            One you like, then tune it
          </ToolRow>
          <ToolRow
            href={BUILDER_OPEN}
            visual={<Tinted icon={Link} tone="text-primary" />}
            title="Open a Link, Code or File"
          >
            A share link, a <span translate="no">tt8:</span> code or a <span translate="no">.toml</span>
          </ToolRow>
          <ToolRow href={BUILDER_DRAFTS} visual={<Tinted icon={History} tone="text-soft-foreground" />} title="Drafts">
            <span data-drafts>Kept in this browser</span>
          </ToolRow>
        </ul>
      </div>
    </Popover>
  )
}

function DocRow({ doc }: { doc: MenuDoc }) {
  return (
    <li>
      <a href={doc.path} class={`${ROW} gap-3 py-2`}>
        <DocIconTile icon={doc.icon} />
        <Text title={doc.label}>
          <span safe>{doc.blurb}</span>
        </Text>
      </a>
    </li>
  )
}

export function DocsMenu({ menu }: { menu: MenuFacts }) {
  return (
    <Popover
      id={MENUS.docs}
      variant="dock"
      dock="start"
      anchor={NAV_ANCHOR}
      label="docs"
      foot={
        <MenuFoot href="/docs" label="Read Docs">
          <span class="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span>
              <b class="font-mono font-medium text-foreground" translate="no" safe>
                {menu.release.version}
              </b>{' '}
              is out
            </span>
            <a
              href={menu.release.url}
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1 text-soft-foreground underline underline-offset-3 hover:text-foreground"
            >
              See What Changed
              <NewTab class="size-3.5" />
            </a>
          </span>
        </MenuFoot>
      }
    >
      <div class="flex gap-2.5 p-2.5">
        <MeltCard size="feature" lift>
          <span
            data-melt
            aria-hidden="true"
            class="absolute inset-x-0 top-0 -z-10 grid h-1/2 place-items-center bg-accent [&_svg]:w-37"
          >
            <Mark />
          </span>
          <Badge variant="glass" class={CORNER}>
            Start here
          </Badge>
          <div class="grid min-w-0 gap-1 px-4.5 pb-4">
            <a
              href={menu.quick.path}
              class={`${NAME} outline-none after:absolute after:inset-0 after:rounded-lg hover:text-primary focus-visible:after:inset-ring-2 focus-visible:after:inset-ring-ring`}
              safe
            >
              {menu.quick.label}
            </a>
            <p class="text-sm text-pretty text-soft-foreground" safe>
              {menu.quick.lede}
            </p>
            <CommandRow command={initOf('npx')} class="mt-2.5" />
          </div>
        </MeltCard>
        <div class="grid min-w-0 flex-1 content-start">
          {menu.groups.map((group, at) => (
            <>
              <p class={cn(HEAD, 'flex items-center gap-1.5', at > 0 && 'pt-3')}>
                <DocGroupIcon group={group.slug} class="size-3.25 flex-none" />
                <span safe>{group.title}</span>
              </p>
              <ul class="grid">
                {group.docs.map((doc) => (
                  <DocRow doc={doc} />
                ))}
              </ul>
            </>
          ))}
        </div>
      </div>
    </Popover>
  )
}
