import { markColors } from '@/lib/marks'
import type { Theme } from '@/lib/themes'
import { TabMark } from './tab-mark'

export interface WindowTab {
  title: string
  theme?: Theme | undefined
}

export function WindowTabs({ tabs, active, room }: { tabs: WindowTab[]; active: number; room?: number }) {
  return (
    <div data-slot="window-tabs" data-many={tabs.length > 1 ? '' : undefined} translate="no">
      {Array.from({ length: room ?? tabs.length }, (_, at) => {
        const tab = tabs[at]

        return (
          <span data-slot="window-tab" data-on={at === active ? '' : undefined} data-open={tab ? '' : undefined}>
            <TabMark {...(tab?.theme ? { colors: markColors(tab.theme) } : {})} on={at === active} />
            <span class="min-w-0 truncate" safe>
              {tab?.title ?? ''}
            </span>
          </span>
        )
      })}
    </div>
  )
}
