import * as say from '../../messages/tui/config.ts'
import type { Legend, Topic } from '../help.ts'
import type { HubTab } from '../hub.ts'
import { MARKS } from '../style.ts'
import { undoTopics } from '../undoing.ts'

export const CHANGED = '•'

export interface TopicsHost {
  readonly hub: HubTab | undefined
  key(key: string): void
  tick(): void
  save(): void
  dirty(): boolean
}

export function configTopics(host: TopicsHost): Topic[] {
  const screens: Topic[] = host.hub
    ? [
        {
          group: 'Finish',
          keys: 'tab shift+tab',
          does: say.switchTabs(),
          run: () => host.key('tab'),
          onBar: true,
        },
      ]
    : []

  return [
    { group: 'Move', keys: '↑↓ / ctrl+j ctrl+k', does: say.moveUpDown(), onBar: true },
    { group: 'Move', keys: 'pgup pgdn', does: say.jumpSection() },
    { group: 'Move', keys: 'home end', does: say.moveEnds() },
    { group: 'Change', keys: '←→', does: say.changeIt(), onBar: true },
    { group: 'Change', keys: 'space', does: say.tickIt(), run: () => host.tick() },
    { group: 'Change', keys: 'enter on a text', does: say.typeIt() },
    { group: 'Change', keys: 'bksp on a preset', does: say.deleteIt(), onBar: true },
    ...undoTopics('Change', (key) => host.key(key), false),
    { group: 'Filter', keys: 'type', does: say.filterList() },
    { group: 'Filter', keys: 'ctrl+u', does: say.clearFilter() },
    {
      group: 'Finish',
      keys: 'enter',
      does: say.saveAll(),
      ...(host.dirty() ? { run: () => host.save() } : {}),
      onBar: true,
    },
    { group: 'Finish', keys: 'esc', does: say.leaveConfig(), onBar: true },
    ...screens,
    { group: 'Help', keys: '? / esc', does: say.closeHelp(), run: () => {}, onBar: true },
  ]
}

export function configLegend(): Legend {
  return [
    [CHANGED, say.legendChanged()],
    [`${MARKS.on} [x]`, say.legendPicked()],
  ]
}
