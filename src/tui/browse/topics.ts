import * as say from '../../messages/tui/browse-help.ts'
import type { Legend, Topic } from '../help.ts'
import { type HubTab, hubNext } from '../hub.ts'
import type { PaletteList } from '../palette-prompt.ts'
import { MARKS } from '../style.ts'
import type { Place } from './model.ts'
import type { Review } from './review.ts'
import type { Search } from './search.ts'
import type { Staged } from './staged.ts'
import type { Row } from './types.ts'

export interface TopicsHost {
  readonly hub: HubTab | undefined
  readonly list: PaletteList<Row>
  readonly staged: Staged
  readonly search: Search
  readonly review: Review
  place(): Place
  key(key: string): void
  take(back: boolean): void
  back(): void
  openSearch(): void
  openForm(): void
  closeSearch(): void
}

export function browseTopics(host: TopicsHost): Topic[] {
  const screens: Topic[] = host.hub
    ? [
        {
          group: 'Help',
          keys: host.place() === 'cards' ? '← / tab  shift+tab' : 'tab  shift+tab',
          does: say.switchTo(hubNext(host.hub)),
          run: () => host.key('tab'),
          onBar: true,
        },
      ]
    : []

  const close: Topic = { group: 'Help', keys: '? / esc', does: say.closeHelp(), run: () => {}, onBar: true }

  const moving: Topic[] = [
    { group: 'Move', keys: '↑↓ / ctrl+j  ctrl+k', does: say.moveUpDown() },
    { group: 'Move', keys: 'pgup  pgdn  home  end', does: say.movePage() },
  ]

  const filtering: [Topic, Topic] = [
    { group: 'Filter', keys: 'type', does: say.filterList() },
    { group: 'Filter', keys: 'ctrl+u', does: say.clearFilter() },
  ]

  if (host.place() === 'search') {
    return [
      ...moving,
      { group: 'Move', keys: '← / esc', does: say.backToBrowse(), run: () => host.closeSearch(), onBar: true },
      {
        group: 'Filter',
        keys: 'type',
        does: say.findWork(),
        more: say.findWorkMore(),
      },
      filtering[1],
      {
        group: 'Add',
        keys: 'space',
        does: say.addOrUndo(),
        more: say.addOrUndoMore(),
        run: () => host.take(false),
        onBar: true,
      },
      { group: 'Add', keys: 'enter', does: say.addAndGo(), run: () => host.take(true), onBar: true },
      {
        group: 'Add',
        keys: 'enter on ⧉',
        does: say.askOrMake(),
        more: say.askOrMakeMore(),
        run: () => host.take(true),
        onBar: true,
      },
      {
        group: 'Add',
        keys: 'ctrl+r',
        does: say.reloadList(),
        more: say.reloadListMore(),
        run: () => host.search.load(),
      },
      ...screens,
      close,
    ]
  }

  const form = host.place() === 'form'
  const panel = host.place() === 'panel'
  const when = (on: boolean, run: () => void) => (on ? { run } : {})

  return [
    ...moving,
    {
      group: 'Move',
      keys: '→ / enter',
      does: say.openOne(),
      ...when(!form, () => host.key('right')),
      onBar: true,
    },
    {
      group: 'Move',
      keys: '← / esc',
      does: say.backToMarketplaces(),
      ...when(panel || form, () => host.back()),
      onBar: true,
    },
    {
      group: 'Palettes',
      keys: 'space',
      does: say.pickOrUnpick(),
      more: say.pickOrUnpickMore(),
      ...when(!form, () => host.key(' ')),
      onBar: true,
    },
    {
      group: 'Palettes',
      keys: 'ctrl+r',
      does: say.takeUpdate(MARKS.update),
      more: say.takeUpdateMore(MARKS.update),
      ...when(panel, () => host.key('ctrl-r')),
      onBar: true,
    },
    ...filtering,
    {
      group: 'Marketplaces',
      keys: 'enter on + Add',
      does: say.addOne(),
      more: say.addOneMore(),
      ...when(!form, () => {
        host.back()
        host.list.select('extra new')
        host.openForm()
      }),
      onBar: true,
    },
    {
      group: 'Marketplaces',
      keys: 'enter on ⌕ Search',
      does: say.findOne(),
      ...when(!form, () => {
        host.back()
        host.list.select('extra search')
        host.openSearch()
      }),
      onBar: true,
    },
    {
      group: 'Marketplaces',
      keys: '↓  past the palettes',
      does: say.marketplaceActions(),
      more: say.marketplaceActionsMore(),
    },
    {
      group: 'Finish',
      keys: 'enter',
      does: say.reviewAndApply(),
      ...when(host.staged.dirty(), () => host.review.open()),
      onBar: true,
    },
    { group: 'Finish', keys: 'esc', does: say.leaveBrowse(), onBar: true },
    ...screens,
    close,
  ]
}

export function browseLegend(): Legend {
  return [
    [MARKS.on, say.legendPicked()],
    [MARKS.off, say.legendNotPicked()],
    [`${MARKS.closed} ${MARKS.opened}`, say.legendWork()],
    [MARKS.update, say.legendUpdate()],
    [MARKS.auto, say.legendAuto()],
    [MARKS.miss, say.legendContrast()],
    [MARKS.star, say.legendStars()],
  ]
}
