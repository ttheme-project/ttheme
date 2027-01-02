import { SITES } from '../../core/booru-sites.ts'
import { SCENES } from '../../core/scenes.ts'
import * as does from '../../messages/tui/find-help.ts'
import type { Legend, Topic } from '../help.ts'
import { MARKS } from '../style.ts'
import { undoTopics } from '../undoing.ts'
import type { Seen } from './draw.ts'
import { SETTINGS } from './settings.ts'
import type { FindView, Mode } from './types.ts'

export function pictureHint(key: string, view: Seen): [string, string][] {
  return view.tiles.length > 1 ? [[key, `picture ×${view.tiles.length}`]] : []
}

function labels(advanced: boolean): string[] {
  return SETTINGS.flatMap((setting) => (Boolean(setting.advanced) === advanced ? [setting.label] : []))
}

interface Key {
  group: string
  keys: string
  does: string
  more?: string
  press?: string
  onBar?: boolean
}

function steps(group: string): Key[] {
  return undoTopics(group).map((topic, i) => ({ ...topic, press: i === 0 ? 'undo' : 'redo' }))
}

const OPEN: Key = {
  group: 'Picture',
  keys: 'o',
  does: does.openPage(),
  more: does.openPageMore(),
  press: 'o',
}

const CREDIT: Key = { group: 'Picture', keys: 'y', does: does.copyCredit(), press: 'y' }

const TUNE_KEYS: Key[] = [
  { group: 'Tune', keys: '↑↓', does: does.chooseTuning() },
  { group: 'Tune', keys: '←→', does: does.change() },
  { group: 'Tune', keys: ', .', does: does.choosePicture(), onBar: true },
  { group: 'Tune', keys: 'shift+←→', does: does.changeBy10() },
  { group: 'Tune', keys: '1-9', does: does.placeIt() },
  { group: 'Tune', keys: '=', does: does.resetThis(), press: '=' },
  { group: 'Tune', keys: '+', does: does.resetAll() },
  ...steps('Tune'),
  {
    group: 'Tune',
    keys: 'c',
    does: does.originalOrTinted(),
    more: does.opacityMore(),
    press: 'c',
  },
  { group: 'Tune', keys: 'x', does: does.cutOutOrBack(), press: 'x', onBar: true },
  {
    group: 'Finish',
    keys: 'enter',
    does: does.installIt(),
    more: does.tuningInstallsMore(),
    press: 'enter',
  },
  { group: 'Finish', keys: 'esc', does: does.backToPictures(), press: 'esc' },
]

export const KEYS: Record<Mode['on'], Key[]> = {
  tune: TUNE_KEYS,
  grid: [
    { group: 'Move', keys: '←↑↓→ / h j k l', does: does.moveBetween() },
    { group: 'Move', keys: 'pgup pgdn / home end', does: does.movePage() },
    { group: 'Picture', keys: 'enter', does: does.tryItOn(), press: 'enter' },
    { group: 'Picture', keys: 'space', does: does.unfoldSet(), press: ' ' },
    OPEN,
    CREDIT,
    {
      group: 'Picture',
      keys: 'ctrl+v / v',
      does: does.ownPicture(),
      more: does.ownPictureGridMore(),
      press: 'v',
    },
    {
      group: 'Search',
      keys: 'tab shift+tab',
      does: does.switchSite(),
      more: does.siteNames(SITES.map((site) => site.name).join(', ')),
      press: 'tab',
    },
    { group: 'Search', keys: '/', does: does.searchTag(), press: '/' },
    {
      group: 'Search',
      keys: '1-9',
      does: does.turnTag(),
      more: does.tagsRowMore(),
    },
    { group: 'Search', keys: 'c', does: does.cutoutsOrAll(), press: 'c' },
    {
      group: 'Search',
      keys: 's',
      does: does.openSettings(),
      more: does.settingsMore(labels(false)),
      press: 's',
    },
    {
      group: 'Search',
      keys: 'a',
      does: does.openAdvanced(),
      more: does.advancedMore(labels(true)),
      press: 'a',
    },
    { group: 'Finish', keys: 'esc', does: does.backToPreview(), press: 'esc' },
  ],
  try: [
    { group: 'Move', keys: '←→ / h l / , .', does: does.choosePicture(), onBar: true },
    {
      group: 'Picture',
      keys: 'enter',
      does: does.installIt(),
      more: does.installQueueMore(),
      press: 'enter',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: '↑↓',
      does: does.moveToTuning(),
      more: does.tuningInstallsMore(),
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'enter on a link',
      does: does.openLink(),
      more: does.openLinkMore(),
    },
    {
      group: 'Picture',
      keys: 'c',
      does: does.originalOrTinted(),
      more: does.pictureInColorsMore(),
      press: 'c',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'x',
      does: does.cutOutOrBack(),
      more: does.cutOutMore(),
      press: 'x',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'i',
      does: does.showDetails(),
      more: does.detailsMore(),
      press: 'i',
      onBar: true,
    },
    {
      group: 'Picture',
      keys: 'shift+←→',
      does: does.switchSample(),
      more: SCENES.map((scene) => scene.name).join(', '),
      onBar: true,
    },
    ...steps('Picture'),
    OPEN,
    CREDIT,
    {
      group: 'Picture',
      keys: 'ctrl+v / v',
      does: does.ownPicture(),
      more: does.ownPictureTryMore(),
      press: 'v',
    },
    { group: 'Finish', keys: 'esc', does: does.backToGrid(), press: 'esc', onBar: true },
  ],
}

export const FIND_MARKS: Legend = [
  [MARKS.link, does.legendLink()],
  [MARKS.on, does.legendOwn()],
  [MARKS.gutter, does.legendOnShow()],
  [MARKS.queued, does.legendQueued()],
]

export function findTopics(view: FindView, press: (key: string) => void): Topic[] {
  const cuts = view.shown?.cut === 'on' || view.shown?.cut === 'off'

  return [
    ...KEYS[view.mode.on].map(({ press: key, ...topic }): Topic => {
      const runs = key !== undefined && (key !== 'x' || cuts)

      const run = () => {
        if (key !== undefined) {
          press(key)
        }
      }

      return { ...topic, ...(runs ? { run } : {}) }
    }),
    { group: 'Help', keys: '? / esc', does: does.closeHelp(), run: () => {} },
  ]
}
