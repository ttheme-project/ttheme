import { escapeHtml, type PropsWithChildren } from '@kitajs/html'
import {
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowRight,
  Clock,
  type IconNode,
  Layers,
  Paintbrush,
  Plus,
  Star,
  Store,
  Upload,
  X,
} from 'lucide'
import { siGithub } from 'simple-icons'
import { LinkButton } from '@/components/ui/button'
import { Empty, EmptyActions, EmptyFace, EmptyTitle } from '@/components/ui/empty'
import { MeltLink } from '@/components/ui/melt-card'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { RowLink } from '@/components/ui/row'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Toggle } from '@/components/ui/toggle'
import type { KeyArt } from '@/lib/art'
import {
  alsoIn,
  categoriesFrom,
  type Category,
  categoryPath,
  type CategorySlug,
  GENRE_KEY,
  genresFrom,
  genresIn,
} from '@/lib/categories'
import type { Facts } from '@/lib/facts'
import {
  BROWSE_PATH,
  FIRST_SORT,
  marketplacePath,
  MARKETPLACES_PATH,
  palettePath,
  searchText,
  type Shelf,
  type Sort,
} from '@/lib/gallery'
import { BrandIcon, Icon, NewTab } from '@/lib/icons'
import { artFor } from '@/lib/key-art'
import { makePath } from '@/lib/names'
import { json } from '@/lib/render'
import { dotsOf } from '@/lib/search-data'
import { BUILTIN, type Theme } from '@/lib/themes'
import { capitalize, cn } from '@/lib/utils'
import { byWork, facetStyle, focusOf, leadOf, tileLook, type WorkEntry, WORN_FACETS } from '@/lib/works'
import { requestUrl } from '../../src/core/names.ts'
import { CommandRow } from './command-row'
import { COUNT, Side, SIDE_GRID, SIDE_SECTION, SideMain, SidePage } from './side-page'
import { WorkArt } from './work-art'
import { MarketBadge, RepoLine, THUMB_SIZES, Updated, updatedAt, WorkThumb } from './work-parts'

type Lens = 'works' | 'marketplaces'

interface Option {
  label: string
  icon: IconNode
}

const LENSES: { lens: Lens; href: string }[] = [
  { lens: 'works', href: BROWSE_PATH },
  { lens: 'marketplaces', href: MARKETPLACES_PATH },
]

const WORK_SORTS = {
  name: { label: 'a–z', icon: ArrowDownAZ },
  palettes: { label: 'Most palettes', icon: ArrowDownWideNarrow },
} satisfies Record<string, Option>

const MARKET_SORTS = {
  popular: { label: 'Popular', icon: Star },
  updated: { label: 'Updated', icon: Clock },
  name: { label: 'a–z', icon: ArrowDownAZ },
} satisfies Record<Sort, Option>

const PUBLISH = [
  { name: 'Make it', text: 'A folder with a file for each work, ready to fill.', command: 'ttheme marketplace init' },
  { name: 'Check it', text: 'Reads it as an install would, before you share it.', command: 'ttheme marketplace check' },
] as const

const SHOWN_STACKS = { usual: 7, three: 8, five: 9 }

const EAGER = 8

const HEADING = 'flex items-baseline gap-2.5 font-display text-display-md font-black'

const STRIP =
  'relative flex gap-1 overflow-x-auto px-5 pb-3 side:grid side:grid-cols-[minmax(0,1fr)] side:gap-0.5 side:overflow-visible side:px-0 side:pb-0'

const STRIP_ROW = 'w-auto flex-none not-side:before:bg-accent not-side:before:bg-none side:w-full'

const BAND = 'not-side:-mx-5 not-side:border-b not-side:px-5'

const TILES =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.25rem),1fr))] gap-4 max-sm:grid-cols-2 max-sm:gap-2.5'

interface Stack {
  id: string | null
  name: string
  native: string | null
  led: string | null
  lang: string | undefined
  themes: Theme[]
  lead: Theme
  art: KeyArt | null
  facets: string
  look: string
  focus: string | null
  dots: readonly string[]
}

function stacksIn(shelf: Shelf): Stack[] {
  return byWork(shelf.palettes).map((group) => {
    const { work, themes } = group
    const lead = leadOf(group)

    return {
      id: work?.id ?? null,
      name: work?.name ?? 'Originals',
      native: work?.native ?? null,
      led: work && !work.native ? lead.name : null,
      lang: work?.lang ?? undefined,
      themes,
      lead,
      art: work ? (artFor(work.id)?.art ?? null) : null,
      facets: facetStyle(lead),
      look: tileLook(lead),
      focus: work ? focusOf(work.id) : null,
      dots: dotsOf(group),
    }
  })
}

function shelfAnchor(shelf: Shelf): string {
  return `shelf-${shelf.id.replace(/[^\w-]/g, '-')}`
}

function Lenses({ lens, counts }: { lens: Lens; counts: Record<Lens, number> }) {
  return (
    <nav
      aria-label="browse by"
      class="flex flex-wrap items-baseline gap-x-6 gap-y-1 side:grid side:justify-items-start side:gap-1.5 side:px-2.5"
    >
      {LENSES.map((one) => (
        <a
          href={one.href}
          data-lens={one.lens}
          aria-current={one.lens === lens ? 'page' : undefined}
          class="flex items-baseline gap-2.5 rounded-sm font-display text-display-md font-black text-muted-foreground underline-offset-4 transition-colors outline-none hover:text-soft-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-foreground forced-colors:aria-[current=page]:underline"
        >
          {escapeHtml(capitalize(one.lens))}
          <span class={COUNT}>{counts[one.lens]}</span>
        </a>
      ))}
    </nav>
  )
}

function RowCount({ value, ...props }: { value: number } & Omit<JSX.HtmlTag, 'class'>) {
  return (
    <span
      {...props}
      class="font-mono text-xs font-normal text-muted-foreground tabular-nums in-aria-pressed:text-soft-foreground in-[[aria-current]]:text-soft-foreground"
    >
      {value}
    </span>
  )
}

function Genres({ entries, slug, current }: { entries: WorkEntry[]; slug: CategorySlug; current: boolean }) {
  const genres = genresIn(slug).map((genre) => ({
    ...genre,
    count: entries.filter((entry) => genresFrom(entry.places).includes(genre.slug)).length,
  }))

  return genres.length === 0 ? null : (
    <div
      role="group"
      aria-label="genre"
      data-genre-filter={current}
      class="contents side:grid side:grid-cols-[minmax(0,1fr)] side:gap-0.5 side:pl-3.5"
    >
      {genres.map((genre) =>
        current ? (
          <Toggle variant="row" value={genre.slug} class={STRIP_ROW}>
            <span safe>{capitalize(genre.label)}</span>
            <RowCount value={genre.count} data-count-of={genre.slug} />
          </Toggle>
        ) : (
          <RowLink
            size="sm"
            href={`${categoryPath(slug)}?${new URLSearchParams({ [GENRE_KEY]: genre.slug })}`}
            data-keep-query
            class={cn(STRIP_ROW, 'font-sans font-medium text-muted-foreground')}
          >
            <span safe>{capitalize(genre.label)}</span>
            <RowCount value={genre.count} data-count-of={genre.slug} />
          </RowLink>
        ),
      )}
    </div>
  )
}

function Places({
  entries,
  categories,
  current,
}: {
  entries: WorkEntry[]
  categories: readonly Category[]
  current: CategorySlug | undefined
}) {
  return (
    <ScrollArea axis="x" class="-mx-5 side:mx-0">
      <nav aria-label="category" class={STRIP}>
        <RowLink
          href={BROWSE_PATH}
          data-keep-query
          aria-current={current === undefined ? 'page' : undefined}
          class={STRIP_ROW}
        >
          <span>All</span>
          <RowCount value={entries.length} data-count-of="" />
        </RowLink>
        {categories.map((one) => (
          <>
            <RowLink
              href={categoryPath(one.slug)}
              data-keep-query
              aria-current={one.slug === current ? 'page' : undefined}
              class={STRIP_ROW}
            >
              <span safe>{capitalize(one.label)}</span>
              <RowCount
                value={entries.filter((entry) => categoriesFrom(entry.places).includes(one.slug)).length}
                data-count-of={one.slug}
              />
            </RowLink>
            <Genres entries={entries} slug={one.slug} current={one.slug === current} />
          </>
        ))}
      </nav>
    </ScrollArea>
  )
}

function YourOwn({ class: className }: { class?: string }) {
  return (
    <nav aria-label="your own" class={cn('grid grid-cols-[minmax(0,1fr)] gap-0.5', className)}>
      <RowLink href={requestUrl('')} target="_blank" rel="noopener" class="font-medium">
        <Icon node={Plus} class="size-4 flex-none text-muted-foreground" />
        <span>Request a character</span>
        <NewTab class="size-3 text-muted-foreground" />
      </RowLink>
      <RowLink href={makePath(null)} class="font-medium">
        <Icon node={Paintbrush} class="size-4 flex-none text-muted-foreground" />
        <span>Make a palette</span>
      </RowLink>
    </nav>
  )
}

function SortBy({ options, first }: { options: Record<string, Option>; first: string }) {
  return (
    <RadioGroup
      variant="underline"
      label="sort"
      class="z-1 col-start-1 row-start-1 min-h-8.5 items-end self-start justify-self-end max-sm:gap-4"
    >
      <span aria-hidden="true" class="pb-1.5 text-sm text-muted-foreground max-sm:hidden">
        Sort
      </span>
      {Object.entries(options).map(([value, option]) => (
        <RadioGroupItem variant="underline" name="sort" value={value} checked={value === first}>
          <Icon node={option.icon} class="max-sm:hidden" />
          {escapeHtml(option.label)}
        </RadioGroupItem>
      ))}
    </RadioGroup>
  )
}

function Listing({ under = false, children }: PropsWithChildren<{ under?: boolean }>) {
  return (
    <div
      class={cn(
        'col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)] gap-10 max-sm:gap-8',
        under && 'max-[1100px]:row-start-2 max-[1100px]:pt-3',
      )}
    >
      {children}
    </div>
  )
}

function Asked({ clear, counted = false }: { clear: string; counted?: boolean }) {
  return (
    <div
      data-asked-for
      hidden
      class="-mb-5 flex min-h-8.5 flex-wrap items-center gap-x-2.5 gap-y-2 pr-55 text-sm text-soft-foreground max-sm:pr-38"
    >
      {counted ? (
        <p data-summary hidden>
          <b data-summary-count class="font-mono font-normal text-foreground tabular-nums"></b>{' '}
          <span data-summary-text></span>
        </p>
      ) : null}
      <LinkButton variant="outline" size="sm" href={clear} data-clear>
        <span data-clear-text translate="no"></span>
        <Icon node={X} />
        <span class="sr-only">clear the search</span>
      </LinkButton>
      <span data-pending hidden class="text-muted-foreground">
        looking up names…
      </span>
    </div>
  )
}

function Hint({ href, label }: { href: string; label: string }) {
  return (
    <p
      data-hint
      hidden
      class="-mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg bg-muted/65 px-3.5 py-2.5 text-sm text-soft-foreground"
    >
      <span data-hint-text></span>
      <a
        data-hint-link
        href={href}
        class="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
      >
        <span safe>{label}</span>
        <Icon node={ArrowRight} class="size-3.5" />
      </a>
    </p>
  )
}

function NoneFound({ everyWork = false }: { everyWork?: boolean }) {
  return (
    <Empty size="block" data-empty hidden>
      <EmptyTitle>
        <span data-empty-title>No palettes yet</span> <EmptyFace data-empty-face />
      </EmptyTitle>
      <span data-empty-text>Ask for one, or make it yourself.</span>
      <EmptyActions data-empty-ask hidden>
        <LinkButton variant="outline" size="sm" href={requestUrl('')} target="_blank" rel="noopener" data-request>
          Request a character
          <NewTab />
        </LinkButton>
        <LinkButton size="sm" href={makePath(null)} data-make>
          Make one
        </LinkButton>
      </EmptyActions>
      {everyWork ? (
        <EmptyActions data-empty-every hidden>
          <LinkButton variant="outline" size="sm" href={BROWSE_PATH} data-keep-query>
            Search every work
          </LinkButton>
        </EmptyActions>
      ) : null}
    </Empty>
  )
}

interface WorkGroup {
  id: string
  slug: CategorySlug | null
  label: string
  href: string | null
  entries: WorkEntry[]
}

function groupsOf(entries: WorkEntry[], categories: readonly Category[], category: Category | undefined): WorkGroup[] {
  const groups = (category ? [category] : categories).map((one) => ({
    id: one.slug,
    slug: one.slug,
    label: one.label,
    href: category ? null : categoryPath(one.slug),
    entries: entries.filter((entry) => categoriesFrom(entry.places).includes(one.slug)),
  }))

  const other = entries.filter((entry) => entry.places.length === 0)

  return category || other.length === 0
    ? groups
    : [...groups, { id: 'other', slug: null, label: 'other', href: null, entries: other }]
}

export function BrowseWorks({
  entries,
  categories,
  shelves,
  facts,
  category,
}: {
  entries: WorkEntry[]
  categories: readonly Category[]
  shelves: Shelf[]
  facts: Facts
  category?: Category
}) {
  const markets = shelves.map((shelf) => ({
    id: shelf.id,
    text: [shelf.id, shelf.repo, shelf.about].join(' ').toLowerCase(),
  }))

  return (
    <SidePage facts={facts} current={BROWSE_PATH} foot={BROWSE_PATH}>
      <browse-works data-category={category?.label} data-slug={category?.slug} class={SIDE_GRID}>
        <Side
          label="browse"
          class={BAND}
          head={<Lenses lens="works" counts={{ works: entries.length, marketplaces: shelves.length }} />}
        >
          <Places entries={entries} categories={categories} current={category?.slug} />
          <YourOwn class={cn('hidden side:grid', SIDE_SECTION)} />
        </Side>
        <SideMain>
          <h1 class="sr-only" safe>
            {category ? `Browse ${category.label} works` : 'Browse works'}
          </h1>
          <div class="grid grid-cols-[minmax(0,1fr)]">
            <SortBy options={WORK_SORTS} first="name" />
            <Listing>
              <Asked clear={category ? categoryPath(category.slug) : BROWSE_PATH} counted />
              <Hint href={MARKETPLACES_PATH} label="See marketplaces" />
              {groupsOf(entries, categories, category).map((group, at) => (
                <section
                  data-group={group.id}
                  aria-labelledby={`group-${group.id}`}
                  class="grid grid-cols-[minmax(0,1fr)] gap-4 max-sm:gap-3.5"
                >
                  <h2 id={`group-${group.id}`} class={HEADING}>
                    {group.href ? (
                      <a href={group.href} data-keep-query class="transition-colors hover:text-primary" safe>
                        {capitalize(group.label)}
                      </a>
                    ) : (
                      <span safe>{capitalize(group.label)}</span>
                    )}
                    <span data-group-count class={COUNT}>
                      {group.entries.length}
                    </span>
                  </h2>
                  <ul data-tiles aria-label={group.label} class={TILES}>
                    {group.entries.map((entry, index) => (
                      <li
                        data-work={entry.id}
                        data-genres={genresFrom(entry.places).join(' ') || undefined}
                        data-search={entry.search}
                        data-names={entry.names}
                        data-palettes={entry.palettes}
                        data-order={index}
                        class="grid"
                      >
                        <WorkThumb
                          href={entry.path}
                          name={entry.name}
                          native={entry.native}
                          lang={entry.lang}
                          dots={entry.dots}
                          art={entry.art}
                          facets={entry.facets}
                          look={entry.look}
                          focus={entry.focus}
                          sizes={THUMB_SIZES}
                          eager={at === 0 && index < EAGER}
                          also={alsoIn(entry.places, group.slug)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <ul data-found-tiles hidden aria-label="works without palettes" class={TILES}></ul>
              <NoneFound everyWork={category !== undefined} />
              <YourOwn class="border-t pt-4 side:hidden" />
            </Listing>
          </div>
        </SideMain>
        <script type="application/json" data-markets>
          {json(markets)}
        </script>
      </browse-works>
    </SidePage>
  )
}

function shownOf(count: number): Record<keyof typeof SHOWN_STACKS, number> {
  const fit = (shown: number) => (count > shown + 1 ? shown : count)

  return { usual: fit(SHOWN_STACKS.usual), three: fit(SHOWN_STACKS.three), five: fit(SHOWN_STACKS.five) }
}

function MarketShelf({ shelf, first }: { shelf: Shelf; first: boolean }) {
  const stacks = stacksIn(shelf)
  const shown = shownOf(stacks.length)
  const next = stacks[Math.min(shown.five, stacks.length - 1)]
  const heading = shelfAnchor(shelf)

  return (
    <section
      data-shelf={shelf.id}
      data-stars={shelf.stars ?? 0}
      data-pushed={shelf.pushedAt ?? ''}
      aria-labelledby={heading}
      class="group/shelf grid grid-cols-[minmax(0,1fr)] gap-4"
    >
      <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
        <span class="flex min-h-8.5 min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 id={heading} class="font-display text-display-md font-black [overflow-wrap:anywhere]">
            <a href={marketplacePath(shelf.id)} translate="no" class="transition-colors hover:text-primary" safe>
              {shelf.id}
            </a>
          </h2>
          <span data-works-count class={COUNT}>
            {stacks.length}
          </span>
          <MarketBadge builtin={shelf.id === BUILTIN} />
        </span>
        <span class="flex flex-wrap items-center justify-between gap-x-8 gap-y-1">
          <p class="text-pretty text-soft-foreground" safe>
            {shelf.about}
          </p>
          <span class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <RepoLine shelf={shelf} />
            <Updated at={updatedAt(shelf)} />
          </span>
        </span>
      </div>
      <ul aria-label="works" class={TILES}>
        {stacks.map((stack, index) => (
          <li
            data-stack
            data-rest={index >= shown.five}
            data-work={stack.id ?? undefined}
            data-search={stack.themes.map(searchText).join('\n')}
            hidden={index >= shown.five}
            class={cn(
              'grid',
              index >= shown.usual && 'hidden group-data-asked/shelf:grid tiles-five:grid',
              index >= shown.usual && index < shown.three && 'tiles-three:grid',
            )}
          >
            <WorkThumb
              href={palettePath(stack.lead)}
              name={stack.name}
              native={stack.native}
              led={stack.led}
              original={stack.id === null}
              lang={stack.lang}
              dots={stack.dots}
              art={stack.art}
              facets={stack.facets}
              look={stack.look}
              focus={stack.focus}
              sizes={THUMB_SIZES}
              eager={first && index < EAGER}
            />
          </li>
        ))}
        {stacks.length > shown.usual ? (
          <li
            data-every
            class={cn(
              'grid',
              stacks.length === shown.three && 'tiles-three:hidden',
              stacks.length === shown.five && 'tiles-five:hidden',
            )}
          >
            <MeltLink
              size="tile"
              href={marketplacePath(shelf.id)}
              class="group/every gap-1 bg-muted/65 p-4 font-display max-sm:p-3"
            >
              <WorkArt
                art={next?.art ?? null}
                facets={next?.facets ?? WORN_FACETS}
                focus={next?.focus}
                sizes={THUMB_SIZES}
                data-next
                class="absolute inset-0 -z-10"
              />
              <b class="text-display-lg font-black">
                <span class="tiles-five:hidden tiles-three:hidden" safe>{`+${stacks.length - shown.usual}`}</span>
                <span class="hidden tiles-three:inline" safe>{`+${stacks.length - shown.three}`}</span>
                <span class="hidden tiles-five:inline" safe>{`+${stacks.length - shown.five}`}</span>
              </b>
              <span class="inline-flex items-center gap-1.5 text-base font-extrabold text-soft-foreground transition-colors group-hover/every:text-foreground max-sm:text-sm">
                See Every Work
                <Icon
                  node={ArrowRight}
                  class="size-4 flex-none transition-[translate] duration-200 motion-safe:group-hover/every:translate-x-0.5"
                />
              </span>
            </MeltLink>
          </li>
        ) : null}
      </ul>
      {shelf.add ? <CommandRow command={`ttheme marketplace add ${shelf.add}`} class="max-w-140" /> : null}
    </section>
  )
}

function Step({ at, name, text, children }: PropsWithChildren<{ at: number; name: string; text: string }>) {
  return (
    <li class="grid grid-cols-[minmax(0,1fr)] content-start gap-2 border-t py-5 lg:row-span-3 lg:grid-rows-subgrid">
      <h3 class="flex items-baseline gap-2.5 font-display text-display-sm font-black">
        <span class="font-mono text-xs font-normal tracking-normal text-muted-foreground">{at}</span>
        {escapeHtml(name)}
      </h3>
      <p class="text-sm text-pretty text-soft-foreground" safe>
        {text}
      </p>
      <div class="mt-1.5 grid grid-cols-[minmax(0,1fr)]">{children}</div>
    </li>
  )
}

function Publish() {
  return (
    <section aria-labelledby="publish" class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <h2 id="publish" class={HEADING}>
        Publish your own
      </h2>
      <ol class="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-3">
        {PUBLISH.map((step, at) => (
          <Step at={at + 1} name={step.name} text={step.text}>
            <CommandRow command={step.command} />
          </Step>
        ))}
        <Step
          at={PUBLISH.length + 1}
          name="Push it"
          text="Give the GitHub repository this topic, and it shows up here within about an hour."
        >
          <CommandRow command="ttheme-marketplace" icon={<BrandIcon icon={siGithub} class="size-3.5 flex-none" />} />
        </Step>
      </ol>
    </section>
  )
}

export function BrowseMarketplaces({ shelves, works, facts }: { shelves: Shelf[]; works: number; facts: Facts }) {
  return (
    <SidePage facts={facts} current={BROWSE_PATH} foot={MARKETPLACES_PATH}>
      <browse-marketplaces class={SIDE_GRID}>
        <Side
          label="browse"
          class={BAND}
          head={<Lenses lens="marketplaces" counts={{ works, marketplaces: shelves.length }} />}
        >
          <ScrollArea axis="x" class="-mx-5 side:mx-0">
            <nav aria-label="marketplaces" data-shelf-list class={STRIP}>
              {shelves.map((shelf, at) => (
                <RowLink
                  href={`#${shelfAnchor(shelf)}`}
                  data-shelf={shelf.id}
                  data-stars={shelf.stars ?? 0}
                  data-pushed={shelf.pushedAt ?? ''}
                  aria-current={at === 0 ? 'location' : undefined}
                  class={STRIP_ROW}
                >
                  <Icon
                    node={shelf.id === BUILTIN ? Layers : Store}
                    class="hidden size-4 flex-none text-muted-foreground side:block"
                  />
                  <span translate="no" class="min-w-0 truncate" safe>
                    {shelf.id}
                  </span>
                </RowLink>
              ))}
            </nav>
          </ScrollArea>
          <nav aria-label="your own" class={cn('hidden side:grid', SIDE_SECTION)}>
            <RowLink href="#publish" class="font-medium">
              <Icon node={Upload} class="size-4 flex-none text-muted-foreground" />
              <span>Publish your own</span>
            </RowLink>
          </nav>
        </Side>
        <SideMain>
          <h1 class="sr-only">Browse marketplaces</h1>
          <div class="grid grid-cols-[minmax(0,1fr)]">
            <SortBy options={MARKET_SORTS} first={FIRST_SORT} />
            <Listing under>
              <Asked clear={MARKETPLACES_PATH} />
              <Hint href={BROWSE_PATH} label="See them as works" />
              <div
                data-shelves
                class="grid grid-cols-[minmax(0,1fr)] gap-14 [container:tiles/inline-size] max-sm:gap-11"
              >
                {shelves.map((shelf, index) => (
                  <MarketShelf shelf={shelf} first={index === 0} />
                ))}
              </div>
              <NoneFound />
              <Publish />
            </Listing>
          </div>
        </SideMain>
      </browse-marketplaces>
    </SidePage>
  )
}
