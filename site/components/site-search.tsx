import { escapeHtml } from '@kitajs/html'
import { ArrowRight, Check, ChevronDown, ChevronRight, Compass, Search, Store, X } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import {
  Combobox,
  ComboboxAside,
  ComboboxCell,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxRow,
} from '@/components/ui/combobox'
import { Empty, EmptyActions, EmptyFace, EmptyTitle } from '@/components/ui/empty'
import { ShortcutKbd } from '@/components/ui/kbd'
import { Popover } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { palettePath } from '@/lib/gallery'
import { Icon, NewTab } from '@/lib/icons'
import { type Hit, lookStyle, type SearchMarket, type SearchPalette, spotOf } from '@/lib/search'
import { BUILTIN, type Theme } from '@/lib/themes'
import { cn } from '@/lib/utils'
import { publisherOf } from '../../src/core/theme.ts'
import { CommandRow } from './command-row'
import { Mark } from './mark'
import { WorkArt } from './work-art'

export const SEARCH_POPUP = 'site-search'

export const SEARCH_BOX = 'site-search-box'

export const SEARCH_FIELD = 'site-search-field'

const SEARCH_LIST = 'site-search-list'

const LABEL = 'text-2xs font-bold tracking-caps text-muted-foreground uppercase'

const PILLS = { 2: 'grid grid-cols-2 gap-x-1', 3: 'grid grid-cols-3 gap-x-1' }

const FACE_LOOK = 4

export type Columns = keyof typeof PILLS

export interface SearchRow extends Hit {
  market: SearchMarket | null
}

export interface SearchView {
  state: 'loading' | 'unloaded' | 'seeking' | 'failed' | 'none' | 'done'
  query: string
  label: string
  worn: string
  own: SearchRow[]
  more: SearchRow[]
  make: string
  request: string
}

function WornFace() {
  return (
    <span data-face>
      <Mark />
      <span
        data-face-name
        translate="no"
        class="min-w-0 truncate font-display text-base leading-5 font-extrabold after:content-(--wear-name)"
      />
    </span>
  )
}

function breakable(text: string): string {
  return escapeHtml(text).replace(/\p{Ll}(?=\p{Lu})/gu, '$&<wbr>')
}

function Named({ text, query, class: className }: { text: string; query: string; class?: string }) {
  const [from, to] = spotOf(text, query) ?? [text.length, text.length]
  const [safeBefore, safeFound, safeAfter] = [text.slice(0, from), text.slice(from, to), text.slice(to)].map(breakable)

  return (
    <span translate="no" class={className}>
      {safeBefore}
      {safeFound ? <mark class="bg-transparent text-primary">{safeFound}</mark> : null}
      {safeAfter}
    </span>
  )
}

function nameId(work: string): string {
  return `site-search-work-${work}-name`
}

function Under({ row: { work, market } }: { row: SearchRow }) {
  const publisher = publisherOf(work.palettes[0]?.name ?? '')

  if (market) return <span safe>{market.about}</span>

  if (publisher && publisher !== BUILTIN) {
    return (
      <span translate="no" class="font-mono" safe>
        {publisher}
      </span>
    )
  }

  const native = work.native ? (
    <span lang={work.lang ?? undefined} translate="no" class="font-display font-extrabold" safe>
      {work.native}
    </span>
  ) : null

  if (work.palettes.length > 0) return native

  return native ? <>{native}, no palettes yet</> : <>No palettes yet</>
}

export function SearchName({ row, query }: { row: SearchRow; query: string }) {
  const { work, market } = row

  return (
    <>
      <b
        id={nameId(work.id)}
        data-search-title
        class={cn('line-clamp-2 wrap-break-word', market ? 'font-mono font-bold' : 'font-display font-black')}
      >
        <Named text={work.name} query={query} />
      </b>
      <small
        data-search-under
        class="block truncate text-muted-foreground group-data-highlighted/row:text-soft-foreground"
      >
        <Under row={row} />
      </small>
    </>
  )
}

export function SearchWorkRow({ row, query, links }: { row: SearchRow; query: string; links: boolean }) {
  const { work, market } = row

  return (
    <ComboboxGroup grid data-search-work={work.id} data-market={market !== null} aria-labelledby={nameId(work.id)}>
      <ComboboxRow data-search-head>
        <ComboboxCell
          id={`site-search-work-${work.id}`}
          value={`work:${work.id}`}
          text={work.name}
          data-search-row
          class="group/row"
        >
          <a href={links ? work.path : undefined} tabindex="-1" data-search-link>
            <span data-search-lead class={market ? 'text-primary' : 'text-muted-foreground'}>
              <Icon node={market ? Store : ChevronRight} class="size-3.5" />
            </span>
            <span data-search-name>
              <SearchName row={row} query={query} />
            </span>
            <div data-search-art>
              <WorkArt
                art={work.art}
                facets={work.facets}
                sizes="(max-width: 631px) 62vw, 320px"
                late
                data-search-picture
                class="absolute inset-0"
                style={work.frame ?? undefined}
              />
            </div>
          </a>
        </ComboboxCell>
        <ComboboxAside data-search-go>
          <a
            href={work.path}
            data-open-work
            class="group/go relative inline-flex items-center gap-1.5 rounded-sm text-xs font-semibold text-primary outline-none after:absolute after:-inset-x-2 after:-inset-y-1.5 focus-visible:ring-2 focus-visible:ring-ring"
          >
            Open Work
            <Icon node={ArrowRight} class="size-3.5 transition-transform duration-150 group-hover/go:translate-x-0.5" />
          </a>
        </ComboboxAside>
      </ComboboxRow>
    </ComboboxGroup>
  )
}

function Face({ palette, worn }: { palette: SearchPalette; worn: boolean }) {
  return (
    <span class="relative flex-none">
      <span data-slot="palette-face" style={lookStyle(palette.look.slice(0, FACE_LOOK))}>
        {palette.face ? <img data-src={palette.face} alt="" decoding="sync" /> : null}
      </span>
      {worn ? (
        <span class="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-primary text-primary-foreground ring-2 ring-background group-data-highlighted/pill:bg-primary-foreground group-data-highlighted/pill:text-primary group-data-highlighted/pill:ring-primary">
          <Icon node={Check} class="size-2.5 stroke-4" />
        </span>
      ) : null}
    </span>
  )
}

function Pill({ work, palette, worn, query }: { work: string; palette: SearchPalette; worn: string; query: string }) {
  const { name, slug } = palette
  const publisher = publisherOf(name)
  const fit = 'flex h-10 items-center gap-2 pr-2 pl-1 text-left'
  const shared = { id: `site-search-${work}-${slug}`, text: slug, variant: 'pill', 'data-search-pill': '' } as const

  const inside = (
    <>
      <Face palette={palette} worn={slug === worn} />
      <Named
        text={slug}
        query={query}
        class="line-clamp-2 min-w-0 font-display text-sm leading-tight font-extrabold wrap-break-word"
      />
    </>
  )

  return publisher === BUILTIN ? (
    <ComboboxItem {...shared} role="gridcell" value={slug} selected={slug === worn}>
      <span class={fit}>{inside}</span>
    </ComboboxItem>
  ) : (
    <ComboboxCell {...shared} value={name}>
      <a href={palettePath({ marketplace: publisher, name: slug })} tabindex="-1" class={fit}>
        {inside}
      </a>
    </ComboboxCell>
  )
}

export function SearchCast({
  row,
  shown,
  columns,
  query,
  worn,
}: {
  row: SearchRow
  shown: SearchPalette[]
  columns: Columns
  query: string
  worn: string
}) {
  const { id } = row.work
  const rows = shown.flatMap((_, at) => (at % columns === 0 ? [shown.slice(at, at + columns)] : []))

  return (
    <div data-search-cast>
      {rows.map((some) => (
        <ComboboxRow class={PILLS[columns]}>
          {some.map((palette) => (
            <Pill work={id} palette={palette} worn={worn} query={query} />
          ))}
        </ComboboxRow>
      ))}
      {shown.length < row.palettes.length ? (
        <ComboboxRow class="mt-1 -ml-2 flex">
          <ComboboxItem
            id={`site-search-more-${id}`}
            role="gridcell"
            variant="action"
            value={`more:${id}`}
            text="show all"
            data-search-pill
          >
            <span class="flex h-7.5 items-center gap-1.5 px-3 text-sm font-semibold">
              Show All
              <Icon node={ChevronDown} class="size-4" />
            </span>
          </ComboboxItem>
        </ComboboxRow>
      ) : null}
    </div>
  )
}

function Ask({ make, request }: { make: string; request: string }) {
  return (
    <>
      <LinkButton size="sm" href={make}>
        Make One
      </LinkButton>
      <LinkButton variant="outline" size="sm" href={request} target="_blank" rel="noopener">
        Request a Character
        <NewTab />
      </LinkButton>
    </>
  )
}

export function SearchBare({ make, request }: { make: string; request: string }) {
  return (
    <ComboboxRow data-search-cast>
      <ComboboxAside class="grid gap-3 px-1 pt-1 text-sm text-soft-foreground">
        Be the first to dress it up!
        <span class="flex flex-wrap gap-2">
          <Ask make={make} request={request} />
        </span>
      </ComboboxAside>
    </ComboboxRow>
  )
}

export function SearchLabel({ markets }: { markets: boolean }) {
  return (
    <p role="presentation" data-search-label class={LABEL}>
      {markets ? 'Marketplaces' : 'More works'}
    </p>
  )
}

const GHOSTS = {
  loading: { big: true, pills: [72, 80, 84, 40, 80, 38, 64, 44, 34], rows: [96, 124, 132, 104, 88] },
  seeking: { big: false, pills: [], rows: [120, 150, 96] },
}

export function SearchGhost({ state }: { state: keyof typeof GHOSTS }) {
  const { big, pills, rows } = GHOSTS[state]

  return (
    <>
      {big ? (
        <span data-ghost-work data-big data-folds>
          <i class="h-4 w-30 rounded-sm" />
          <i class="mt-2.5 h-2 w-19 rounded-sm" />
          <i data-search-art />
        </span>
      ) : (
        <span data-search-label class={LABEL}>
          More works
        </span>
      )}
      {pills.length > 0 ? (
        <span data-search-cast class="grid grid-cols-3 gap-x-1 max-[440px]:grid-cols-2">
          {pills.map((width) => (
            <span class="flex h-10 items-center gap-2 pl-1">
              <i class="size-7.5 rounded-full" />
              <i class="h-2.5 rounded-sm" style={`width:${width}px`} />
            </span>
          ))}
        </span>
      ) : null}
      {rows.map((width) => (
        <span data-ghost-work data-folds={big}>
          <i class="h-2.5 rounded-sm" style={`width:${width}px`} />
          <i class="mt-2 h-2 rounded-sm" style={`width:${Math.round(width * 0.72)}px`} />
          <i data-search-art />
        </span>
      ))}
    </>
  )
}

export function SearchLost() {
  return (
    <ComboboxRow data-search-lost>
      <ComboboxAside class="flex items-center justify-between gap-3 text-sm text-soft-foreground">
        Couldn't look further than our own works.
        <Button variant="outline" size="sm" data-search-again>
          Try Again
        </Button>
      </ComboboxAside>
    </ComboboxRow>
  )
}

function AgainButton() {
  return (
    <Button size="sm" data-search-again>
      Try Again
    </Button>
  )
}

export function SearchEmpty({ view }: { view: SearchView }) {
  if (view.state === 'unloaded') {
    return (
      <Empty size="block">
        <EmptyTitle>Couldn't load the palettes</EmptyTitle>
        <EmptyActions>
          <AgainButton />
        </EmptyActions>
      </Empty>
    )
  }

  const failed = view.state === 'failed'

  return (
    <Empty size="block">
      <EmptyTitle>
        <span>
          {failed ? "Couldn't look up “" : 'No work called “'}
          <span translate="no" safe>
            {failed ? view.query : view.label}
          </span>
          {failed ? '”' : '” yet'}
        </span>{' '}
        <EmptyFace />
      </EmptyTitle>
      <span class="text-sm">
        {failed
          ? 'The name lookup did not answer. Try again, or make it yourself.'
          : 'Look for its work by title, ask for one, or make it yourself.'}
      </span>
      <EmptyActions>
        {failed ? <AgainButton /> : null}
        {failed ? (
          <LinkButton variant="outline" size="sm" href={view.make}>
            Make One
          </LinkButton>
        ) : (
          <Ask make={view.make} request={view.request} />
        )}
      </EmptyActions>
    </Empty>
  )
}

export function SearchFoot({
  href,
  query,
  trying,
  seeking = false,
}: {
  href: string | null
  query: string
  trying: Theme | null
  seeking?: boolean
}) {
  return (
    <div data-dock-foot class="@container text-sm">
      {trying ? (
        <CommandRow command={`ttheme use ${trying.name}`} class="mb-2 h-10 flex-1" />
      ) : (
        <span class="flex min-h-9 min-w-0 items-center gap-2 font-semibold text-foreground [&_[data-slot=mark]]:h-4">
          <Mark />
          {seeking ? (
            <span class="truncate">
              Looking further for “
              <span translate="no" safe>
                {query}
              </span>
              ”…
            </span>
          ) : (
            <span class="truncate">Search your favorite work or character!</span>
          )}
          {href ? null : (
            <span aria-hidden="true" translate="no" class="flex-none font-normal text-muted-foreground">
              (・ω・)
            </span>
          )}
        </span>
      )}
      {href ? (
        <a href={href} data-dock-go class="group/go">
          {query ? (
            <>
              <span class={cn(trying && '@max-md:sr-only')}>See All Results</span>
              <Icon node={ArrowRight} class="size-4 transition-transform duration-150 group-hover/go:translate-x-0.5" />
            </>
          ) : (
            <>
              <Icon node={Compass} class="size-4" />
              <span class={cn(trying && '@max-md:sr-only')}>Browse Works</span>
            </>
          )}
        </a>
      ) : null}
    </div>
  )
}

export function SiteSearch() {
  return (
    <site-search class="flex min-w-0 flex-auto">
      <Combobox grid filter={false}>
        <search id={SEARCH_BOX} data-search-box class="relative flex min-w-0 flex-auto">
          <button
            type="button"
            data-search-open
            aria-haspopup="dialog"
            aria-expanded="false"
            aria-controls={SEARCH_POPUP}
            aria-keyshortcuts="Meta+K Control+K"
            class="flex min-w-0 flex-auto text-left outline-none"
          >
            <span class="sr-only">palette in use</span>
            <span data-tool="worn">
              <span data-tool-paint>
                <WornFace />
              </span>
            </span>
            <span data-tool="find">
              <i data-tool-paint />
              <span data-find-hint class="flex items-center gap-1.5">
                <Icon node={Search} class="size-4 flex-none header-wide:mr-1" />
                <span class="sr-only header-wide:not-sr-only header-wide:truncate header-wide:text-sm header-wide:text-muted-foreground">
                  Search<span data-find-rest> your favorite work!</span>
                </span>
                <ShortcutKbd letter="K" variant="bare" class="header-plain:hidden" />
              </span>
            </span>
          </button>
          <label id={SEARCH_FIELD} data-search-field class="absolute hidden items-center gap-2.5 text-soft-foreground">
            <Icon node={Search} class="size-4 flex-none" />
            <ComboboxInput
              list={SEARCH_LIST}
              label="search works, characters and palettes"
              placeholder="Search your favorite work!"
              name="q"
              enterkeyhint="search"
              aria-haspopup="grid"
              aria-keyshortcuts="Meta+K Control+K"
              class="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              data-search-close
              aria-label="close search"
              class="grid size-7 flex-none place-items-center rounded-full text-soft-foreground outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon node={X} class="size-4" />
            </button>
          </label>
        </search>
        <Popover
          id={SEARCH_POPUP}
          manual
          variant="search"
          dock="end"
          anchor={SEARCH_BOX}
          label="search works and palettes"
        >
          <i aria-hidden="true" data-dock-wedge />
          <i aria-hidden="true" data-search-run />
          <div data-dock-body data-search-body>
            <ScrollArea corners="top" data-search-scroll class="flex-1">
              <ComboboxList grid id={SEARCH_LIST} label="works and palettes" data-search-list />
            </ScrollArea>
            <div data-search-ghost aria-hidden="true" hidden />
            <div data-search-none hidden class="grid place-content-center pb-8" />
          </div>
          <div data-search-foot />
        </Popover>
      </Combobox>
    </site-search>
  )
}
