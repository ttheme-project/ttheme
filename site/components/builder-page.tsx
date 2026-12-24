import { History, Info, Palette } from 'lucide'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TabsCount, TabsList, TabsPanel, TabsTrigger } from '@/components/ui/tabs'
import { blankEdit, type BuilderData, editOf, madeMode, nameTrouble } from '@/lib/builder'
import {
  aboutOf,
  draftListOf,
  fileOf,
  gateOf,
  marketOf,
  marksIn,
  modesOf,
  rowsOf,
  seedRowsOf,
  slotVars,
} from '@/lib/builder-view'
import type { Facts } from '@/lib/facts'
import { Icon } from '@/lib/icons'
import { plain } from '@/lib/phrase'
import { json } from '@/lib/render'
import type { Shared } from '@/lib/share'
import type { Pane } from '@/lib/view-types'
import { grow, SEEDS } from '../../src/core/seeds.ts'
import { listOf, misses, slotLabel } from '../../src/core/slots.ts'
import { brightLinks } from '../../src/core/tune.ts'
import { DraftsPanel } from './builder-drafts'
import { ExportDialog } from './builder-export'
import { AddPopover, LinkSection, LinkStrip } from './builder-link'
import { AboutPanel, BuilderBar, ColorsPanel, EditMode, GatePopover, SeedsPanel, StatusText } from './builder-parts'
import { PictureInput, PictureVeil } from './builder-picture'
import { StartPopover } from './builder-start'
import { MockWindow } from './mock-window'
import { DetailChecks, DetailColors, DetailSection, passText, WorkspaceDetails } from './workspace-details'
import { WorkspacePage, WorkspaceSide, WorkspaceStage } from './workspace-shell'

export function BuilderPage({
  data,
  panes,
  facts,
  shared,
}: {
  data: BuilderData
  panes: Pane[]
  facts: Facts
  shared: Shared | null
}) {
  const seeded = listOf(grow(SEEDS))
  const blank = data.first === null
  const edit = data.first ? editOf(data.first.draft, data.first.name, true, 'first', 0) : blankEdit(seeded, 'first', 0)
  const list = edit.made
  const missed = misses(list)
  const gate = gateOf(list)
  const linked = new Set(brightLinks(list).keys())
  const rows = rowsOf(list, missed, new Set(), 'hex', null, linked, false)
  const mode = madeMode(edit)
  const about = aboutOf(edit, 'made')

  return (
    <WorkspacePage
      current="/builder"
      facts={facts}
      status={
        <span data-status class="flex min-w-0 items-center gap-2">
          <StatusText status={{ ok: true, text: plain('Your drafts stay in this browser') }} />
        </span>
      }
    >
      <palette-builder class="workspace" data-stack="window">
        {shared && shared.palettes.length > 1 ? <LinkStrip shared={shared} /> : null}
        <WorkspaceSide
          aria-label="palette"
          head={
            <TabsList label="sidebar" variant="track" class="w-full" data-panels>
              <TabsTrigger
                variant="track"
                value="colors"
                selected
                id="builder-tab-colors"
                aria-controls="builder-colors"
              >
                <Icon node={Palette} class="size-3.5" />
                <span data-first-tab>{blank ? 'Seeds' : 'Colors'}</span>
              </TabsTrigger>
              <TabsTrigger
                variant="track"
                value="about"
                selected={false}
                id="builder-tab-about"
                aria-controls="builder-about"
              >
                <Icon node={Info} class="size-3.5" />
                About
              </TabsTrigger>
              <TabsTrigger
                variant="track"
                value="drafts"
                selected={false}
                id="builder-tab-drafts"
                aria-controls="builder-drafts"
              >
                <Icon node={History} class="size-3.5" />
                Drafts
                <TabsCount data-drafts-count hidden />
              </TabsTrigger>
            </TabsList>
          }
        >
          <ScrollArea corners="bottom" class="app:flex-1">
            <div
              data-side
              class="[--pane-end:--spacing(5)] [--pane-start:--spacing(5)] app:min-h-0 app:flex-1 app:overflow-y-auto app:overscroll-contain app:[--pane-end:var(--rim)]"
            >
              <TabsPanel id="builder-colors" aria-labelledby="builder-tab-colors" selected>
                <PictureInput />
                <SeedsPanel seeds={seedRowsOf(SEEDS)} list={seeded} gate={gateOf(seeded)} open={blank} />
                <ColorsPanel rows={rows} format="hex" hidden={blank} />
              </TabsPanel>
              <AboutPanel
                about={about}
                modes={modesOf(edit)}
                link={shared ? <LinkSection shared={shared} /> : undefined}
              />
              <DraftsPanel list={draftListOf([], edit.id, '', null, 0)} />
            </div>
          </ScrollArea>
        </WorkspaceSide>
        <BuilderBar
          name={edit.name}
          problem={nameTrouble(edit.name)}
          source={edit.source}
          mark={marksIn(list)}
          changed={0}
          gate={gate}
          link={shared?.link ?? null}
        />
        <main id="content" aria-label="preview" data-stage class="flex min-h-0 min-w-0 flex-col [grid-area:stage]">
          <WorkspaceStage>
            <MockWindow
              panes={panes}
              prefix="builder"
              style={slotVars(list)}
              controls={<EditMode made={mode} editing={mode} />}
            />
          </WorkspaceStage>
        </main>
        <WorkspaceDetails class="hidden">
          <div data-draft class="grid grid-cols-[minmax(0,1fr)]">
            <DetailSection name="colors" aside="Click to edit" first>
              <DetailColors colors={list} missed={missed} action="edit" />
            </DetailSection>
            <DetailSection
              name="contrast"
              aside={
                <span data-detail-pass safe>
                  {passText(gate.lines)}
                </span>
              }
            >
              <DetailChecks lines={gate.lines} />
            </DetailSection>
          </div>
        </WorkspaceDetails>
        <StartPopover />
        <PictureVeil />
        <GatePopover gate={gate} names={list.map((_, slot) => slotLabel(slot).name)} />
        {shared ? <AddPopover shared={shared} /> : null}
        <ExportDialog
          file={fileOf(edit)}
          link={{ link: null, code: null, failed: null }}
          market={marketOf('', '')}
          description=""
        />
        <script type="application/json" data-builder>
          {json(data)}
        </script>
      </palette-builder>
    </WorkspacePage>
  )
}
