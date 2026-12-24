import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { markColors } from '@/lib/marks'
import type { Theme } from '@/lib/themes'
import { TabMark } from './tab-mark'

export function WindowTabs({ themes, active }: { themes: readonly Theme[]; active: string }) {
  return (
    <div data-slot="window-tabs">
      <RadioGroup variant="window" label="terminal tabs">
        {themes.map((theme) => (
          <RadioGroupItem
            variant="window"
            class="window-tab"
            name="terminal-tab"
            value={theme.name}
            checked={theme.name === active}
          >
            <TabMark colors={markColors(theme)} />
            <span data-tab-name class="min-w-0 truncate" translate="no" safe>
              {theme.name}
            </span>
          </RadioGroupItem>
        ))}
      </RadioGroup>
    </div>
  )
}
