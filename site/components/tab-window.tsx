import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { markColors } from '@/lib/marks'
import type { Theme } from '@/lib/themes'
import { TabMark } from './tab-mark'

export interface WindowTab {
  id: number
  theme: Theme
}

export function WindowTabs({ tabs, active }: { tabs: WindowTab[]; active: number }) {
  return (
    <RadioGroup variant="tab" label="terminal tabs">
      {tabs.map((tab) => (
        <RadioGroupItem variant="tab" name="terminal-tab" value={String(tab.id)} checked={tab.id === active}>
          <TabMark colors={markColors(tab.theme)} />
          <span class="min-w-0 truncate" translate="no" safe>
            {tab.theme.name}
          </span>
        </RadioGroupItem>
      ))}
    </RadioGroup>
  )
}
