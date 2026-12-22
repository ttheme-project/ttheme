import { ArrowRight, Check, Compass, Search, Store, X } from 'lucide'
import { Badge } from '@/components/ui/badge'
import { LinkButton } from '@/components/ui/button'
import {
  Combobox,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLink,
  ComboboxList,
} from '@/components/ui/combobox'
import { Empty, EmptyActions, EmptyFace, EmptyTitle } from '@/components/ui/empty'
import { ShortcutKbd } from '@/components/ui/kbd'
import { MeltCard } from '@/components/ui/melt-card'
import { Popover } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { FoundWork } from '@/lib/found'
import { marketplacePath, MARKETPLACES_PATH, searchText } from '@/lib/gallery'
import { Icon, NewTab } from '@/lib/icons'
import { markColors } from '@/lib/marks'
import { tick } from '@/lib/scroll'
import { lookMark, type SearchMarket, type SearchWork } from '@/lib/search'
import type { Theme } from '@/lib/themes'
import { cn } from '@/lib/utils'
import { leadOf, shelfFocusOf, tileLook, workPath, type WorkShelf } from '@/lib/works'
import { CommandRow } from './command-row'
import { Mark } from './mark'
import { PaletteMark } from './palette-mark'
import { WorkArt } from './work-art'

export const SEARCH_POPUP = 'site-search'

export const SEARCH_BOX = 'site-search-box'

export const SEARCH_LIST = 'site-search-list'

export const SEARCH_FIELD = 'site-search-field'

const ROW =
  'group/row flex min-h-10 min-w-0 items-center gap-3 rounded-xl px-2.5 py-1.5 text-sm outline-none transition-colors duration-150 data-highlighted:bg-muted'

export type Arts = ReadonlyMap<string, Pick<SearchWork, 'art' | 'facets'>>

export interface OtherWork {
  work: SearchWork
  marketplace: string
}

export interface SearchView {
  query: string
  state: 'loading' | 'unloaded' | 'naming' | 'done' | 'failed'
  shelves: WorkShelf[]
  worn: string
  arts: Arts
  others: OtherWork[]
  found: FoundWork[]
  markets: SearchMarket[]
  label: string
  make: string
  request: string
}

function WornLabel() {
  return (
    <>
      <span class="contents header-tight:hidden">
        <PaletteMark />
      </span>
      <span class="sr-only">palette in use</span>
      <span class="flex min-w-0 flex-1 items-baseline gap-2.5">
        <span
          data-wear-label
          translate="no"
          class="relative min-w-0 truncate font-display text-sm font-extrabold after:content-(--wear-name)"
        />
        <span class="min-w-0 flex-1 truncate text-sm text-faint-foreground header-search:sr-only">
          Search your favorite work!
        </span>
      </span>
      <Icon node={Search} class="size-4 flex-none text-muted-foreground" />
    </>
  )
}

function Shelf({ shelf, worn, arts }: { shelf: WorkShelf; worn: string; arts: Arts }) {
  const lead = leadOf(shelf)
  const wearing = shelf.themes.find((theme) => theme.name === worn)
  const pictured = shelf.work ? arts.get(shelf.work.id) : undefined

  return (
    <ComboboxGroup
      aria-labelledby={`site-search-${shelf.key}-work`}
      data-shelf
      data-lead={lead.name}
      data-work={shelf.work?.id}
      {...tick(shelf.work?.name ?? 'Originals', markColors(lead))}
    >
      <MeltCard size="shelf" style={tileLook(wearing ?? lead)}>
        {pictured ? (
          <WorkArt
            art={pictured.art}
            facets={pictured.facets}
            focus={shelf.work ? shelfFocusOf(shelf.work.id) : null}
            sizes="320px"
            late
            data-melt-side
            class="absolute inset-y-0 right-0 -z-10 w-52 max-[440px]:w-32"
          />
        ) : null}
        <span class="absolute top-2 right-2 z-1 flex items-center gap-1.5">
          <Badge variant="glass" data-shelf-use>
            In use
          </Badge>
          {shelf.work ? (
            <LinkButton href={workPath(shelf.work.id)} variant="glass" size="xs" data-open-work>
              Open
              <Icon node={ArrowRight} class="size-3.5" />
            </LinkButton>
          ) : null}
        </span>
        <p
          id={`site-search-${shelf.key}-work`}
          aria-hidden="true"
          class="relative mb-1 grid min-w-0 justify-items-start gap-px px-1.5"
        >
          <span
            translate={shelf.work ? 'no' : undefined}
            class="max-w-full truncate font-display text-base leading-tight font-black"
            safe
          >
            {shelf.work?.name ?? 'Originals'}
          </span>
          {shelf.work?.native ? (
            <span
              lang={shelf.work.lang ?? undefined}
              translate="no"
              class="max-w-44 truncate font-display text-2xs font-extrabold text-soft-foreground transition-colors duration-200 motion-reduce:transition-none"
              safe
            >
              {shelf.work.native}
            </span>
          ) : null}
        </p>
        {shelf.themes.map((theme) => (
          <ComboboxItem
            id={`site-search-${shelf.key}-${theme.name}`}
            value={theme.name}
            text={searchText(theme)}
            selected={theme.name === worn}
            class="group/option relative flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm transition-[background-color] duration-150 data-highlighted:bg-foreground/10"
          >
            <PaletteMark colors={markColors(theme)} />
            <span class="min-w-0 truncate font-display font-extrabold" translate="no" safe>
              {theme.name}
            </span>
            <Icon node={Check} class="hidden size-3.5 flex-none text-primary group-data-selected/option:block" />
          </ComboboxItem>
        ))}
      </MeltCard>
    </ComboboxGroup>
  )
}

function Native({ native, lang }: { native: string | null; lang: string | null }) {
  return native ? (
    <span
      class="min-w-0 truncate font-display text-xs font-extrabold text-muted-foreground"
      lang={lang ?? undefined}
      translate="no"
      safe
    >
      {native}
    </span>
  ) : null
}

function OtherRow({ other }: { other: OtherWork }) {
  const { work, marketplace } = other
  const lead = work.palettes[0]

  return (
    <ComboboxLink
      id={`site-search-work-${work.id}`}
      href={work.path}
      value={`work:${work.id}`}
      text={work.name}
      class={ROW}
    >
      <PaletteMark colors={lead ? lookMark(lead.look) : undefined} />
      <span class="flex min-w-0 flex-1 items-baseline gap-2">
        <span class="max-w-full shrink-0 truncate font-display text-base font-extrabold" translate="no" safe>
          {work.name}
        </span>
        <Native native={work.native} lang={work.lang} />
      </span>
      <span class="flex-none font-mono text-xs text-muted-foreground" translate="no" safe>
        {marketplace}
      </span>
      <Icon
        node={ArrowRight}
        class="size-4 flex-none text-muted-foreground transition-transform duration-150 group-hover/row:translate-x-0.5"
      />
    </ComboboxLink>
  )
}

function FoundRow({ work }: { work: FoundWork }) {
  return (
    <ComboboxLink
      id={`site-search-found-${work.id}`}
      href={workPath(work.id)}
      value={`found:${work.id}`}
      text={work.name}
      class={ROW}
    >
      <span aria-hidden="true" class="h-5 w-11 flex-none rounded-full border border-dashed border-border" />
      <span class="flex min-w-0 flex-1 items-baseline gap-2">
        <span class="max-w-full shrink-0 truncate font-display text-base font-extrabold" translate="no" safe>
          {work.name}
        </span>
        <Native native={work.native} lang={work.lang} />
      </span>
      <span class="flex-none text-xs text-muted-foreground">No palettes yet</span>
    </ComboboxLink>
  )
}

function MarketRow({ markets, query }: { markets: SearchMarket[]; query: string }) {
  const one = markets.length === 1 ? markets[0] : undefined
  const href = one ? marketplacePath(one.id) : `${MARKETPLACES_PATH}?${new URLSearchParams({ q: query })}`

  return (
    <ComboboxLink id="site-search-markets" href={href} value="markets" text={query} class={ROW}>
      <span class="grid size-6 flex-none place-items-center rounded-md bg-accent text-primary">
        <Icon node={Store} class="size-3.5" />
      </span>
      <span class="min-w-0 flex-1 truncate text-soft-foreground">
        {one ? (
          <>
            <span translate="no" safe>
              {one.id}
            </span>{' '}
            is a marketplace
          </>
        ) : (
          <span>
            Marketplaces matching “
            <span translate="no" safe>
              {query}
            </span>
            ”
          </span>
        )}
      </span>
      <Icon node={ArrowRight} class="size-4 flex-none text-muted-foreground" />
    </ComboboxLink>
  )
}

export function SearchShelves({ view }: { view: SearchView }) {
  if (view.state === 'loading') {
    return <p class="px-2.5 py-2 text-xs text-muted-foreground">Loading the palettes…</p>
  }

  if (view.state === 'unloaded') {
    return <p class="px-2.5 py-2 text-xs text-muted-foreground">Couldn't load the palettes</p>
  }

  const more = view.others.length > 0 || view.found.length > 0 || view.markets.length > 0
  const empty = view.shelves.length === 0 && !more

  return (
    <>
      {view.shelves.map((shelf) => (
        <Shelf shelf={shelf} worn={view.worn} arts={view.arts} />
      ))}
      {more ? (
        <div class="grid gap-0.5">
          <p class="mt-1.5 mb-1 px-2.5 text-2xs font-bold tracking-caps text-muted-foreground uppercase">More works</p>
          {view.others.map((other) => (
            <OtherRow other={other} />
          ))}
          {view.found.map((work) => (
            <FoundRow work={work} />
          ))}
          {view.markets.length > 0 ? <MarketRow markets={view.markets} query={view.query} /> : null}
        </div>
      ) : null}
      {view.state === 'naming' ? (
        <p class="px-2.5 py-2 text-xs text-muted-foreground">
          Looking up “
          <span translate="no" safe>
            {view.query}
          </span>
          ”…
        </p>
      ) : null}
      {empty && view.state !== 'naming' ? (
        <Empty size="block">
          <EmptyTitle>
            <span>
              {view.state === 'failed' ? 'No work matches “' : 'No work called “'}
              <span translate="no" safe>
                {view.state === 'failed' ? view.query : view.label}
              </span>
              {view.state === 'failed' ? '”' : '” yet'}
            </span>{' '}
            <EmptyFace />
          </EmptyTitle>
          <span class="text-sm">
            {view.state === 'failed'
              ? 'The name lookup did not answer — ask for one, or make it yourself.'
              : 'Look for its work by title, ask for one, or make it yourself.'}
          </span>
          <EmptyActions>
            <LinkButton variant="outline" size="sm" href={view.request} target="_blank" rel="noopener">
              Request a character
              <NewTab />
            </LinkButton>
            <LinkButton size="sm" href={view.make}>
              Make one
            </LinkButton>
          </EmptyActions>
        </Empty>
      ) : null}
    </>
  )
}

export function SearchFoot({ href, query, trying }: { href: string | null; query: string; trying: Theme | null }) {
  return (
    <div class="@container flex h-15 items-center justify-between gap-3 border-t border-border px-5 text-sm">
      {trying ? (
        <CommandRow command={`ttheme use ${trying.name}`} class="h-10 flex-1" />
      ) : (
        <span class="flex min-w-0 items-center gap-2 font-semibold text-foreground [&_[data-slot=mark]]:h-4">
          <Mark />
          <span class="truncate">Search your favorite work or character!</span>
          <span aria-hidden="true" translate="no" class="flex-none font-normal text-muted-foreground">
            (・ω・)
          </span>
        </span>
      )}
      {href ? (
        <a
          href={href}
          class="group/go inline-flex flex-none items-center gap-1.5 rounded-sm font-semibold text-foreground outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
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
    <site-search class="flex min-w-0 flex-1 items-center justify-end">
      <Combobox filter={false}>
        <search
          id={SEARCH_BOX}
          data-search-box
          class="relative flex h-10 w-130 min-w-0 shrink items-center self-center"
        >
          <button
            type="button"
            data-search-open
            aria-haspopup="dialog"
            aria-expanded="false"
            aria-controls={SEARCH_POPUP}
            aria-keyshortcuts="Meta+K Control+K"
            class="flex h-10 w-full min-w-0 items-center gap-2.5 rounded-full border border-border bg-card pr-2 pl-3.5 text-left shadow-sm transition-colors outline-none hover:border-input hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <WornLabel />
            <ShortcutKbd letter="k" class="flex-none header-search:hidden" />
          </button>
          <label
            id={SEARCH_FIELD}
            data-search-field
            class="hidden h-10 min-w-0 items-center gap-2.5 rounded-full border border-border bg-card pr-1.5 pl-3.5 text-soft-foreground shadow-md transition-colors has-focus-visible:border-ring"
          >
            <PaletteMark />
            <ComboboxInput
              list={SEARCH_LIST}
              label="search works, characters and palettes"
              placeholder="Search your favorite work!"
              name="q"
              enterkeyhint="search"
              aria-keyshortcuts="Meta+K Control+K"
              class="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-faint-foreground [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              data-search-close
              aria-label="close search"
              class="grid size-7 flex-none place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon node={X} class="size-3.5" />
            </button>
          </label>
        </search>
        <Popover
          id={SEARCH_POPUP}
          manual
          variant="search"
          align="end"
          anchor={SEARCH_FIELD}
          label="search works and palettes"
        >
          <ScrollArea ticks corners="top" class="flex-1">
            <ComboboxList
              id={SEARCH_LIST}
              label="palettes by work"
              data-search-list
              class="grid min-h-0 flex-1 auto-rows-max grid-cols-[minmax(0,1fr)] gap-1.5 overflow-y-auto overscroll-contain scrollbar-gutter-stable p-2 bars:pr-6"
            />
          </ScrollArea>
          <div data-search-foot />
        </Popover>
      </Combobox>
    </site-search>
  )
}
