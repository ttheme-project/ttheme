import { escapeHtml } from '@kitajs/html'
import { ChevronRight, Star } from 'lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyFace } from '@/components/ui/empty'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { RowLink } from '@/components/ui/row'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import type { Facts, Repo } from '@/lib/facts'
import { BROWSE_PATH, BUILTIN_URL, palettePath, REPO, repoUrl, searchText } from '@/lib/gallery'
import { gateMarks, gatePassed, passes } from '@/lib/gate'
import { Icon } from '@/lib/icons'
import { markColors, markStyle } from '@/lib/marks'
import { json } from '@/lib/render'
import { tick } from '@/lib/scroll'
import { type Scene, sceneLines, SCENES, useOf } from '@/lib/sessions'
import { type GateRule, type Marketplace, shortName, type Theme } from '@/lib/themes'
import { capitalize, cn, plural } from '@/lib/utils'
import { wearStyle } from '@/lib/wear'
import { byWork, leadOf, leadsOf } from '@/lib/works'
import type { Where, WorkspaceData } from '@/lib/workspace'
import { misses } from '../../src/core/slots.ts'
import { AnsiStrip } from './ansi-strip'
import { ByMode } from './by-mode'
import { CommandRow, InitLine, InitRow } from './command-row'
import { PaletteMark } from './palette-mark'
import { ChecksHead, GateList, SwatchGrid } from './palette-parts'
import { RepoLink } from './repo-link'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'
import { DetailChecks, DetailColors, DetailSection, passText, WorkspaceDetails } from './workspace-details'
import {
  GateButton,
  TitleFacts,
  TitleLine,
  WorkspaceBar,
  WorkspacePage,
  WorkspaceSide,
  WorkspaceStage,
  WorkspaceTitle,
} from './workspace-shell'

type View = 'all' | Scene

const VIEWS: View[] = ['all', ...SCENES]

const COLS = 50

const SHOWN: Record<Scene, string> = {
  shell: 'group-has-[input[value=shell]:checked]/preview:block',
  git: 'group-has-[input[value=git]:checked]/preview:block',
  test: 'group-has-[input[value=test]:checked]/preview:block',
  colors: 'group-has-[input[value=colors]:checked]/preview:block',
}

function InstallRow({ where }: { where: Where }) {
  return where ? (
    <CommandRow command={`ttheme marketplace add ${where.add}`} class="bg-card" />
  ) : (
    <InitRow class="bg-card" />
  )
}

export function WorkspaceHead({ theme, heading }: { theme: Theme; heading?: string }) {
  const name = 'truncate font-display text-display-sm font-black'

  return (
    <>
      {heading ? (
        <h1 class="sr-only" safe>
          {heading}
        </h1>
      ) : null}
      <TitleLine>
        {heading ? (
          <h2 class={name} translate="no" safe>
            {theme.name}
          </h2>
        ) : (
          <h1 class={name} translate="no" safe>
            {theme.name}
          </h1>
        )}
        <PaletteMark colors={markColors(theme)} size="title" />
      </TitleLine>
    </>
  )
}

export function statusOf(theme: Theme): string {
  return `"${theme.name}"${theme.work ? ` ${theme.work.name}` : ''}`
}

function ScenePanes({ theme }: { theme: Theme }) {
  const use = useOf(theme)

  return (
    <div class="split:grid split:min-h-full split:grid-cols-1 split:gap-px split:bg-[color-mix(in_oklab,var(--bg)_55%,black)] split:@min-[46rem]:grid-cols-[minmax(26rem,1fr)_minmax(0,1fr)] app:split:@min-[46rem]:h-full app:split:@min-[46rem]:grid-rows-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      {SCENES.map((scene) => (
        <TerminalScreen
          lines={sceneLines(scene, use)}
          cols={COLS}
          class={cn(
            'hidden overflow-hidden px-6 pt-5 pb-6 split:block split:min-h-0 split:bg-(--bg) split:px-5 split:pt-4 split:pb-3.5 split:[--fit-max:var(--text-code)]',
            SHOWN[scene],
          )}
        />
      ))}
      <p
        aria-hidden="true"
        class="col-span-full hidden h-6 items-center justify-between gap-4 bg-(--a2) px-2.5 font-mono text-xs text-(--bg) split:flex"
      >
        <span class="flex-none">
          <b>[ttheme]</b> 0:all*
        </span>
        <span data-status class="truncate" translate="no" safe>
          {statusOf(theme)}
        </span>
      </p>
    </div>
  )
}

export function PaletteFacts({ theme, gate }: { theme: Theme; gate: GateRule[] }) {
  return (
    <>
      <PopoverTrigger
        popover="workspace-slots"
        render={(props) => (
          <Button {...props} variant="muted" size="chip" aria-label="colors, copy one">
            <AnsiStrip theme={theme} size="chip" />
            Colors
          </Button>
        )}
      />
      <ByMode
        theme={theme}
        render={(shown) => (
          <PopoverTrigger
            popover="workspace-gate"
            render={(props) => <GateButton {...props} marks={gateMarks(shown, gate)} />}
          />
        )}
      />
    </>
  )
}

export function GatePanel({ theme, gate, where }: { theme: Theme; gate: GateRule[]; where: Where }) {
  return (
    <ByMode
      theme={theme}
      render={(shown) => (
        <>
          <ChecksHead
            summary={`${shown.name} passes ${gatePassed(shown, gate)} of ${gate.length}${where ? ', which only advise' : ''}`}
          />
          <GateList theme={shown} gate={gate} />
        </>
      )}
    />
  )
}

export function SlotsPanel({ theme }: { theme: Theme }) {
  return (
    <>
      <div class="flex items-baseline justify-between gap-3">
        <p class="text-2xs font-bold tracking-caps text-muted-foreground uppercase">colors</p>
        <p class="text-xs text-muted-foreground">Click a color to copy it</p>
      </div>
      <ByMode theme={theme} render={(shown) => <SwatchGrid theme={shown} />} />
      {theme.from && (
        <p class="text-xs text-muted-foreground">
          From{' '}
          <span translate="no" safe>
            {theme.from}
          </span>
        </p>
      )}
    </>
  )
}

export function UseCommand({ theme }: { theme: Theme }) {
  return <CommandRow command={`ttheme use ${shortName(theme.id)}`} />
}

export function PaletteDetails({ theme, gate, where }: { theme: Theme; gate: GateRule[]; where: Where }) {
  return (
    <ByMode
      theme={theme}
      render={(shown) => {
        const colors = [shown.background, shown.foreground, shown.cursor, shown.selectionBackground, ...shown.ansi]

        const lines = gate.map((rule, at) => {
          const value = shown.gate[at] as number

          return { rule, value, ok: passes({ value, min: rule.min, max: rule.max }), slots: [] }
        })

        return (
          <>
            <DetailSection name="colors" aside="Click to copy">
              <DetailColors colors={colors} missed={misses(colors)} action="copy" />
              {shown.from ? (
                <p class="text-xs text-muted-foreground">
                  From{' '}
                  <span translate="no" safe>
                    {shown.from}
                  </span>
                </p>
              ) : null}
            </DetailSection>
            <DetailSection name="contrast" aside={<span safe>{passText(lines)}</span>}>
              <DetailChecks lines={lines} />
              {where ? <p class="text-xs text-muted-foreground">These checks only advise.</p> : null}
            </DetailSection>
          </>
        )
      }}
    />
  )
}

function Seat({ face }: { face: string | null }) {
  return face ? (
    <span data-slot="palette-face" data-size="row">
      <img src={face} alt="" loading="lazy" decoding="async" />
    </span>
  ) : (
    <PaletteMark />
  )
}

function Tree({
  palettes,
  current,
  faceFor,
}: {
  palettes: Theme[]
  current: Theme
  faceFor: (theme: Theme) => string | null
}) {
  return (
    <ScrollArea ticks corners="bottom" class="max-h-80 app:max-h-none app:flex-1">
      <nav
        aria-label="works"
        data-tree
        class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start overflow-y-auto overscroll-contain scrollbar-gutter-stable px-3 pt-3 pb-2 bars:pr-6 app:pl-5"
      >
        {byWork(palettes).map((shelf) => {
          const { work, themes } = shelf
          const lead = leadOf(shelf)
          const open = themes.includes(current)
          const title = work?.name ?? 'Originals'

          return (
            <Collapsible
              open={open}
              data-group
              data-name={`${title} ${work?.native ?? ''}`.toLowerCase()}
              {...tick(title, markColors(lead))}
              class="group/work"
            >
              <CollapsibleTrigger row="md" class="group-data-open/work:text-foreground">
                <Icon
                  node={ChevronRight}
                  class="size-3.5 flex-none text-faint-foreground transition-transform duration-150 group-data-open/work:rotate-90 motion-reduce:transition-none"
                />
                <PaletteMark colors={markColors(lead)} />
                <span class="min-w-0 flex-1 truncate" translate={work ? 'no' : undefined} safe>
                  {title}
                </span>
                <span data-count class="flex-none font-mono text-xs font-normal text-muted-foreground tabular-nums">
                  {escapeHtml(String(themes.length))}
                </span>
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <ul class="grid grid-cols-[minmax(0,1fr)] pt-0.5 pb-2 pl-7.5">
                  {work?.native ? (
                    <li
                      class="px-2.5 pb-1 text-xs text-muted-foreground"
                      lang={work.lang ?? undefined}
                      translate="no"
                      safe
                    >
                      {work.native}
                    </li>
                  ) : null}
                  {themes.map((theme) => (
                    <li data-search={searchText(theme)}>
                      <RowLink
                        size="sm"
                        look="person"
                        href={palettePath(theme)}
                        data-pick={theme.name}
                        aria-current={theme === current ? 'page' : undefined}
                        style={markStyle(markColors(theme))}
                      >
                        <Seat face={faceFor(theme)} />
                        <span class="min-w-0 flex-1 truncate" translate="no" safe>
                          {theme.name}
                        </span>
                        {work && theme === lead ? (
                          <>
                            <Icon
                              node={Star}
                              class="size-3 flex-none text-soft-foreground in-[[aria-current]]:text-(--bg)"
                            />
                            <span class="sr-only">, lead</span>
                          </>
                        ) : null}
                      </RowLink>
                    </li>
                  ))}
                </ul>
              </CollapsiblePanel>
            </Collapsible>
          )
        })}
        <Empty data-empty hidden>
          No palette matches <EmptyFace />
        </Empty>
      </nav>
    </ScrollArea>
  )
}

function MarketplaceFacts({
  marketplace,
  count,
  repo,
}: {
  marketplace: Marketplace | null
  count: number
  repo: Repo | null
}) {
  const stars = marketplace ? marketplace.stars : (repo?.stars ?? null)
  const facts = [plural(count, 'palette'), ...(stars === null ? [] : [plural(stars, 'GitHub star')])]

  return (
    <span class="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
      <RepoLink
        href={marketplace ? repoUrl(marketplace.repo) : BUILTIN_URL}
        repo={marketplace ? marketplace.repo : REPO}
      />
      <span safe>{[...facts, ...(marketplace ? [] : ['built in'])].join(', ')}</span>
      {!marketplace ? null : marketplace.license ? (
        <span translate="no" safe>
          {marketplace.license}
        </span>
      ) : (
        <Badge variant="warning">no license stated</Badge>
      )}
    </span>
  )
}

export function MarketplaceWorkspace({
  marketplace,
  palettes,
  theme,
  gate,
  facts,
  faceFor,
  heading,
}: {
  marketplace: Marketplace | null
  palettes: Theme[]
  theme: Theme
  gate: GateRule[]
  facts: Facts
  faceFor: (theme: Theme) => string | null
  heading?: string
}) {
  const where: Where = marketplace ? { id: marketplace.id, repo: marketplace.repo, add: marketplace.add } : null
  const data: WorkspaceData = { where, gate, start: (leadsOf(palettes)[0] as Theme).name, current: theme.name }

  return (
    <WorkspacePage
      current={BROWSE_PATH}
      facts={facts}
      status={<MarketplaceFacts marketplace={marketplace} count={palettes.length} repo={facts.repo} />}
    >
      <marketplace-workspace class="workspace">
        <WorkspaceSide
          aria-label="works and palettes"
          head={
            <search class="w-full">
              <SearchField
                size="md"
                name="query"
                placeholder="Search works or palettes"
                aria-label="search works and palettes"
                shortcut="k"
              />
            </search>
          }
        >
          <Tree palettes={palettes} current={theme} faceFor={faceFor} />
        </WorkspaceSide>
        <div data-mode-scope class="contents">
          <main id="content" class="flex min-w-0 flex-col [grid-area:bar/bar/stage/stage] app:min-h-0">
            <WorkspaceBar class="flex-wrap">
              <WorkspaceTitle class="flex-[1_1_14rem]">
                <div data-head class="contents">
                  <WorkspaceHead theme={theme} heading={heading} />
                </div>
                <TitleFacts data-facts class="hidden app:flex beside:hidden">
                  <PaletteFacts theme={theme} gate={gate} />
                </TitleFacts>
              </WorkspaceTitle>
              <div class="hidden max-w-full min-w-0 flex-[0_1_auto] app:block beside:hidden">
                <InstallRow where={where} />
              </div>
            </WorkspaceBar>
            <WorkspaceStage>
              <TerminalFrame
                role="region"
                aria-label="preview"
                data-palette-preview
                style={wearStyle(theme)}
                mode
                raised
                class="group/preview flex min-h-96 flex-col app:min-h-0 app:flex-1"
                tabs={
                  <ScrollArea axis="x" class="flex-1">
                    <RadioGroup variant="tab" label="view" class="max-[560px]:overflow-x-auto">
                      {VIEWS.map((view) => (
                        <RadioGroupItem
                          variant="tab"
                          name="scene"
                          value={view}
                          checked={view === 'all'}
                          class="max-[560px]:flex-none"
                        >
                          <span data-mark aria-hidden="true">
                            ❯
                          </span>
                          {escapeHtml(capitalize(view))}
                        </RadioGroupItem>
                      ))}
                    </RadioGroup>
                  </ScrollArea>
                }
              >
                <ScrollArea axis="both" class="flex-1">
                  <div data-scenes class="@container min-h-0 flex-1 overflow-auto">
                    <ScenePanes theme={theme} />
                  </div>
                </ScrollArea>
              </TerminalFrame>
            </WorkspaceStage>
            <Popover id="workspace-gate" label="contrast checks" inset="padded" align="start">
              <div data-gate-panel class="contents">
                <GatePanel theme={theme} gate={gate} where={where} />
              </div>
            </Popover>
            <Popover id="workspace-slots" label="colors" inset="padded" align="start">
              <div data-slots-panel class="contents">
                <SlotsPanel theme={theme} />
              </div>
            </Popover>
          </main>
          <WorkspaceDetails>
            <DetailSection name="use it" first>
              <div class="grid grid-cols-[minmax(0,1fr)] gap-2">
                {where ? <CommandRow command={`ttheme marketplace add ${where.add}`} /> : <InitLine />}
                <div data-use-command class="grid grid-cols-[minmax(0,1fr)]">
                  <UseCommand theme={theme} />
                </div>
              </div>
            </DetailSection>
            <div data-palette-details class="grid grid-cols-[minmax(0,1fr)]">
              <PaletteDetails theme={theme} gate={gate} where={where} />
            </div>
          </WorkspaceDetails>
        </div>
        <script type="application/json" data-workspace>
          {json(data)}
        </script>
      </marketplace-workspace>
    </WorkspacePage>
  )
}
