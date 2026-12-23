import { markColors } from '@/lib/marks'
import type { Theme } from '@/lib/themes'
import { TabMark } from './tab-mark'

export function WindowTabs({ themes, active }: { themes: readonly Theme[]; active: string }) {
  return (
    <div data-slot="window-tabs" translate="no">
      {themes.map((theme) => {
        const on = theme.name === active

        return (
          <span data-slot="window-tab" data-name={theme.name} data-on={on ? '' : undefined}>
            <TabMark colors={markColors(theme)} on={on} />
            <span class="min-w-0 truncate" safe>
              {theme.name}
            </span>
          </span>
        )
      })}
    </div>
  )
}
