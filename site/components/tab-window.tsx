import { Plus } from 'lucide'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Icon } from '@/lib/icons'
import { markColors } from '@/lib/marks'
import { tabLines } from '@/lib/sessions'
import type { Theme } from '@/lib/themes'
import { wearStyle } from '@/lib/wear'
import { CommandRow } from './command-row'
import { TabMark } from './tab-mark'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

export const FIRST_TABS = 3

export const MOST_TABS = 4

export interface WindowTab {
  id: number
  theme: Theme
}

export function NewTabLabel({ next }: { next: Theme }) {
  return (
    <>
      new tab on{' '}
      <span translate="no" safe>
        {next.name}
      </span>
    </>
  )
}

export function TabSession({ theme }: { theme: Theme }) {
  return (
    <TerminalScreen
      lines={tabLines(theme)}
      decorative
      class="overflow-hidden px-5.5 pt-1.5 text-base [--term-leading:1.7] max-[640px]:text-code"
    />
  )
}

export function TabUse({ theme }: { theme: Theme }) {
  return <CommandRow command={`ttheme use ${theme.name}`} />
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

export function TabWindow({ tabs, active, next }: { tabs: WindowTab[]; active: number; next: Theme }) {
  const shown = (tabs.find((tab) => tab.id === active) ?? tabs[0]) as WindowTab

  return (
    <TerminalFrame
      data-tab-window
      style={wearStyle(shown.theme)}
      recolor
      roomy
      class="flex min-h-0 flex-1 flex-col rounded-3xl shadow-sm"
      tabs={
        <div class="flex min-w-0 flex-1 items-center gap-1.5">
          <WindowTabs tabs={tabs} active={active} />
          <Button variant="scene" size="icon-sm" data-new-tab>
            <Icon node={Plus} />
            <span data-new-tab-label class="sr-only">
              <NewTabLabel next={next} />
            </span>
          </Button>
        </div>
      }
    >
      <div data-tab-session data-melt-lines class="min-h-0 flex-1 overflow-hidden">
        <TabSession theme={shown.theme} />
      </div>
      <div class="flex flex-none flex-wrap items-end justify-between gap-x-6 gap-y-3 px-5.5 pb-5.5">
        <div class="grid gap-1">
          <h3 class="font-display text-display-md font-black">A different one per tab</h3>
          <p class="text-sm text-(--fg)/80">This tab only. Every other tab keeps its own.</p>
        </div>
        <div data-tab-use class="w-80 max-w-full">
          <TabUse theme={shown.theme} />
        </div>
      </div>
    </TerminalFrame>
  )
}
