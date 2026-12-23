import { ArrowRight, ChevronRight } from 'lucide'
import { LinkButton } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { RowLink } from '@/components/ui/row'
import { type Place, placeLinks } from '@/lib/categories'
import type { Facts } from '@/lib/facts'
import type { FoundCast, FoundPage, FoundWork } from '@/lib/found'
import { BROWSE_PATH, marketplacePath, palettePath } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { type Branch, factsOf, type Lineage, type Upper, worksIn } from '@/lib/lineage'
import { markColors } from '@/lib/marks'
import { makePath } from '@/lib/names'
import { json } from '@/lib/render'
import { BUILTIN } from '@/lib/themes'
import { capitalize, cn } from '@/lib/utils'
import { longestEm } from '@/lib/wear'
import type { WorkMarket, WorkPage } from '@/lib/work-page'
import { type CastPick, focusOf, type Neighbor, workPath } from '@/lib/works'
import { CastHead, CastList, Member, PickRow, Request } from './cast-members'
import { Crumbs } from './page-head'
import { PaletteMark } from './palette-mark'
import { COUNT, Side, SIDE_GRID, SideMain, SidePage } from './side-page'
import { WorkHero } from './work-art'
import { MarketBadge, RepoLine, Updated, updatedAt } from './work-parts'
import { WorkPreview } from './work-preview'

const PUBLISH_PATH = '/docs/guide/make#publish-a-marketplace'

const SHOWN_BRANCHES = 8

const FEW_LEFT = 2

const OPEN_NEAR = 2

export const HERO_SIZES = '(min-width: 900px) 80vw, 100vw'

const HEADING = 'flex items-baseline gap-2.5 font-display text-display-sm font-black'

const SECTION = 'grid grid-cols-[minmax(0,1fr)] gap-3'

const GO =
  'group/go inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring'

function Go() {
  return (
    <Icon
      node={ArrowRight}
      class="size-3.5 flex-none transition-[translate] duration-200 motion-safe:group-hover/go:translate-x-0.5"
    />
  )
}

function Name({ name }: { name: string }) {
  return (
    <h1
      data-work-name
      translate="no"
      style={`--longest:${longestEm(name).toFixed(2)}`}
      class="font-display font-black text-balance [overflow-wrap:anywhere]"
    >
      {name.split(/(?<=[a-z])(?=[A-Z])/).map((part, at) => (
        <>
          {at > 0 ? <wbr /> : null}
          <span safe>{part}</span>
        </>
      ))}
    </h1>
  )
}

function WorkHead({
  name,
  native,
  lang,
  places,
  above,
  pictured,
}: {
  name: string
  native: string | null
  lang: string | null
  places: readonly Place[]
  above: readonly Upper[]
  pictured: boolean
}) {
  const links = placeLinks(places)
  const uppers = above.map((upper) => ({ label: upper.name, href: workPath(upper.id), named: true }))
  const trail = uppers.length > 0 ? uppers : [{ label: 'Works' }]

  return (
    <div
      class={cn(
        'grid grid-cols-[minmax(0,1fr)] gap-1.5 [container-type:inline-size] side:mr-3 side:ml-2.5',
        pictured && 'not-side:[&>nav]:text-soft-foreground',
      )}
    >
      <Crumbs trail={[{ label: 'Browse', href: BROWSE_PATH }, ...trail]} />
      <Name name={name} />
      {native === null && links.length === 0 ? null : (
        <p class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm text-soft-foreground">
          {native === null ? null : (
            <span translate="no" lang={lang ?? undefined} class="font-display font-extrabold" safe>
              {native}
            </span>
          )}
          {links.map((link) => (
            <a href={link.href} class="underline-offset-4 hover:text-foreground hover:underline" safe>
              {capitalize(link.label)}
            </a>
          ))}
        </p>
      )}
    </div>
  )
}

function Cast({
  id,
  work,
  lang,
  findable,
  pictured,
  head,
  count,
  picks,
  several,
  members,
}: {
  id: string
  work: string
  lang: string | null
  findable: boolean
  pictured: boolean
  head: JSX.Element
  count: number
  picks: readonly CastPick[]
  several: boolean
  members: readonly FoundCast[]
}) {
  return (
    <cast-search data-work={id} data-name={work} data-lang={lang ?? ''} data-findable={findable} class="contents">
      <Side
        label="characters"
        class={pictured ? 'pt-32' : undefined}
        head={
          <>
            {head}
            <CastHead count={count} />
          </>
        }
      >
        <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
          <CastList data-cast aria-labelledby="characters">
            {picks.map((pick, at) => (
              <PickRow pick={pick} market={several} current={at === 0} />
            ))}
            {members.map((member) => (
              <Member member={member} lang={lang} />
            ))}
            <Request work={work} />
          </CastList>
          <p data-cast-note hidden class="px-2.5 text-sm text-muted-foreground" />
        </div>
      </Side>
    </cast-search>
  )
}

function Markets({ markets }: { markets: readonly WorkMarket[] }) {
  return (
    <section aria-labelledby="marketplaces" class={SECTION}>
      <h2 id="marketplaces" class={HEADING}>
        Marketplaces <span class={COUNT}>{markets.length}</span>
      </h2>
      <ul class="grid grid-cols-[minmax(0,1fr)] border-t">
        {markets.map(({ shelf, works }) => (
          <li class="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b py-3">
            <span class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5">
              <a
                href={marketplacePath(shelf.id)}
                translate="no"
                class="rounded-sm font-display text-base font-extrabold transition-colors outline-none [overflow-wrap:anywhere] hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                safe
              >
                {shelf.id}
              </a>
              <MarketBadge builtin={shelf.id === BUILTIN} />
              <RepoLine shelf={shelf} />
              <Updated at={updatedAt(shelf)} />
            </span>
            <a href={marketplacePath(shelf.id)} class={GO}>
              <span>
                See All {works} Works
                <span class="sr-only">
                  {' '}
                  in{' '}
                  <span translate="no" safe>
                    {shelf.id}
                  </span>
                </span>
              </span>
              <Go />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function BranchRow({ branch }: { branch: Branch }) {
  const row = 'flex min-h-12 min-w-0 items-center justify-between gap-4 py-2'

  const about = (
    <>
      <span
        translate="no"
        class="min-w-0 font-display text-base leading-snug font-extrabold [overflow-wrap:anywhere]"
        safe
      >
        {branch.name}
      </span>
      <span class="flex flex-none items-center gap-2.5 font-mono text-xs text-muted-foreground">
        <span safe>{factsOf(branch)}</span>
        {branch.id === null ? null : <Icon node={ChevronRight} class="size-4 text-faint-foreground" />}
      </span>
    </>
  )

  return (
    <li class="grid min-w-0 border-b">
      {branch.id === null ? (
        <span class={row}>{about}</span>
      ) : (
        <a
          href={workPath(branch.id)}
          class={cn(
            row,
            'rounded-sm transition-colors outline-none hover:text-primary focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
          )}
        >
          {about}
        </a>
      )}
    </li>
  )
}

const BRANCHES = 'grid grid-cols-[minmax(0,1fr)] gap-x-10 lg:grid-cols-2'

function Works({ lineage }: { lineage: Lineage }) {
  const { branches } = lineage
  const works = worksIn(lineage)
  const shown = branches.length > SHOWN_BRANCHES + FEW_LEFT ? SHOWN_BRANCHES : branches.length
  const rest = branches.slice(shown)

  return works < 2 ? null : (
    <section aria-labelledby="works" class={SECTION}>
      <h2 id="works" class={HEADING}>
        Works <span class={COUNT}>{works}</span>
      </h2>
      <div class="grid grid-cols-[minmax(0,1fr)] border-t">
        <ol class={BRANCHES}>
          {branches.slice(0, shown).map((branch) => (
            <BranchRow branch={branch} />
          ))}
        </ol>
        {rest.length === 0 ? null : (
          <Collapsible class="group/more grid grid-cols-[minmax(0,1fr)]">
            <CollapsibleTrigger class="mt-3.5 justify-self-start rounded-sm text-sm font-medium text-primary outline-none group-open/more:hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              Show {rest.length} more
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <ol class={BRANCHES}>
                {rest.map((branch) => (
                  <BranchRow branch={branch} />
                ))}
              </ol>
            </CollapsiblePanel>
          </Collapsible>
        )}
      </div>
    </section>
  )
}

function NoPalettes({ work }: { work: FoundWork }) {
  return (
    <section aria-labelledby="palettes" class="grid justify-items-start gap-3.5">
      <h2 id="palettes" class="font-display text-display-md font-black">
        No palettes yet
      </h2>
      <p class="max-w-[62ch] text-pretty text-soft-foreground">
        No marketplace has a palette of{' '}
        <span translate="no" class="font-semibold text-foreground" safe>
          {work.name}
        </span>{' '}
        yet — make one yourself, or publish a marketplace of your own.
      </p>
      <span class="flex flex-wrap gap-2">
        <LinkButton size="md" href={makePath(work.id)}>
          Make one
        </LinkButton>
        <LinkButton variant="outline" size="md" href={PUBLISH_PATH}>
          Publish a marketplace
        </LinkButton>
      </span>
    </section>
  )
}

function NeighborWork({ neighbor, open }: { neighbor: Neighbor; open: boolean }) {
  return (
    <li class="relative border-b">
      <Collapsible open={open} class="group/work">
        <CollapsibleTrigger class="flex min-h-12 items-center gap-2.5 rounded-sm pr-12 font-display text-base font-extrabold transition-colors outline-none hover:text-primary focus-visible:inset-ring-2 focus-visible:inset-ring-ring">
          <Icon
            node={ChevronRight}
            class="size-3.5 flex-none text-faint-foreground transition-transform duration-150 group-data-open/work:rotate-90 motion-reduce:transition-none"
          />
          <PaletteMark colors={markColors(neighbor.lead)} />
          <span translate="no" class="min-w-0 truncate" safe>
            {neighbor.name}
          </span>
          <span class="flex-none font-mono text-xs font-normal text-muted-foreground tabular-nums">
            {neighbor.palettes.length}
          </span>
        </CollapsibleTrigger>
        <CollapsiblePanel>
          <ul class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-x-4 gap-y-0.5 pb-4 pl-3.5">
            {neighbor.palettes.map((theme) => (
              <li class="grid min-w-0">
                <RowLink size="sm" href={palettePath(theme)}>
                  <PaletteMark colors={markColors(theme)} />
                  <span translate="no" class="min-w-0 truncate" safe>
                    {theme.name}
                  </span>
                </RowLink>
              </li>
            ))}
          </ul>
        </CollapsiblePanel>
      </Collapsible>
      <a
        href={neighbor.path}
        class="group/go absolute top-0 right-0 grid size-12 place-items-center rounded-lg text-muted-foreground transition-colors outline-none hover:text-primary focus-visible:inset-ring-2 focus-visible:inset-ring-ring"
      >
        <span class="sr-only">
          open{' '}
          <span translate="no" safe>
            {neighbor.name}
          </span>
        </span>
        <Go />
      </a>
    </li>
  )
}

function Near({ near }: { near: readonly Neighbor[] }) {
  return (
    <section aria-labelledby="near" class={SECTION}>
      <h2 id="near" class={HEADING}>
        Palettes of related works{' '}
        <span class={COUNT}>{near.reduce((sum, { palettes }) => sum + palettes.length, 0)}</span>
      </h2>
      <ul class="grid grid-cols-[minmax(0,1fr)] border-t">
        {near.map((neighbor) => (
          <NeighborWork neighbor={neighbor} open={near.length <= OPEN_NEAR} />
        ))}
      </ul>
    </section>
  )
}

export function FoundView({ page, facts, path }: { page: FoundPage; facts: Facts; path: string }) {
  const { work, cast, lineage, near } = page
  const pictured = work.art !== null

  const head = (
    <WorkHead
      name={work.name}
      native={work.native}
      lang={work.lang}
      places={work.places}
      above={lineage.above}
      pictured={pictured}
    />
  )

  return (
    <SidePage
      facts={facts}
      current={BROWSE_PATH}
      foot={path}
      under={work.art ? <WorkHero art={work.art} sizes={HERO_SIZES} focus={null} /> : undefined}
    >
      <div data-work-main class={SIDE_GRID}>
        <Cast
          id={work.id}
          work={work.name}
          lang={work.lang}
          findable={cast.length > 0}
          pictured={pictured}
          head={head}
          count={cast.length}
          picks={[]}
          several={false}
          members={cast}
        />
        <SideMain class={cn('gap-12', pictured && 'side:pt-108')}>
          <NoPalettes work={work} />
          {near.length > 0 ? <Near near={near} /> : null}
          <Works lineage={lineage} />
        </SideMain>
      </div>
    </SidePage>
  )
}

export function WorkView({ page, facts, path }: { page: WorkPage; facts: Facts; path: string }) {
  const { work, cast, picks, more, markets, places, lineage, art, lead } = page
  const adds = Object.fromEntries(markets.map(({ shelf }) => [shelf.id, shelf.add]))
  const shown = picks[0]?.theme ?? lead
  const pictured = art !== null

  const head = (
    <WorkHead
      name={work.name}
      native={work.native}
      lang={work.lang}
      places={places}
      above={lineage.above}
      pictured={pictured}
    />
  )

  return (
    <SidePage
      facts={facts}
      current={BROWSE_PATH}
      foot={path}
      under={art ? <WorkHero art={art} sizes={HERO_SIZES} focus={focusOf(work.id)} /> : undefined}
    >
      <work-page data-work-main class={SIDE_GRID}>
        <Cast
          id={work.id}
          work={work.name}
          lang={work.lang}
          findable={page.findable}
          pictured={pictured}
          head={head}
          count={cast.length + more.filter((member) => !cast.some((slot) => slot.id === member.name)).length}
          picks={picks}
          several={markets.length > 1}
          members={more}
        />
        <SideMain class={cn('gap-12', pictured && 'side:pt-83')}>
          <WorkPreview theme={shown} add={adds[shown.marketplace] ?? null} />
          <Markets markets={markets} />
          <Works lineage={lineage} />
        </SideMain>
        <script type="application/json" data-adds>
          {json(adds)}
        </script>
      </work-page>
    </SidePage>
  )
}
