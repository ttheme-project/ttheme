import { Monitor, Moon, Sun } from 'lucide'
import { Button } from '@/components/ui/button'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'

const ITEMS = [
  { label: 'dark', icon: Moon, shown: 'in-data-[setting=dark]:flex' },
  { label: 'light', icon: Sun, shown: 'in-data-[setting=light]:flex' },
  { label: 'system', icon: Monitor, shown: 'in-data-[setting=system]:flex' },
] as const satisfies readonly { label: string; icon: typeof Moon; shown: string }[]

export function ModeSwitch({ large = false, class: className }: { large?: boolean; class?: string }) {
  return (
    <mode-switch class={cn('flex', className)}>
      <Button variant="outline" size="icon-round" class={cn('size-10 shadow-sm', large && 'size-11')}>
        {ITEMS.map((item) => (
          <span class={cn('hidden size-full items-center justify-center', item.shown)}>
            <Icon node={item.icon} />
            <span class="sr-only">mode {item.label}</span>
          </span>
        ))}
      </Button>
    </mode-switch>
  )
}
