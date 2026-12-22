import { Monitor, Moon, Sun } from 'lucide'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'

const ITEMS = [
  { label: 'dark', icon: Moon, shown: 'in-data-[setting=dark]:grid' },
  { label: 'light', icon: Sun, shown: 'in-data-[setting=light]:grid' },
  { label: 'system', icon: Monitor, shown: 'in-data-[setting=system]:grid' },
] as const satisfies readonly { label: string; icon: typeof Moon; shown: string }[]

export function ModeSwitch() {
  return (
    <mode-switch class="flex flex-none">
      <button type="button" data-tool="mode">
        <i data-tool-paint />
        {ITEMS.map((item) => (
          <span data-mode-icon class={cn('hidden place-items-center', item.shown)}>
            <Icon node={item.icon} class="size-4" />
            <span class="sr-only">mode {item.label}</span>
          </span>
        ))}
      </button>
    </mode-switch>
  )
}
