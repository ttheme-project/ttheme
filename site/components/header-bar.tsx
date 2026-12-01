import { cn } from '@/lib/utils'
import { ModeSwitch } from './mode-switch'
import { PalettePicker } from './palette-picker'

export function HeaderBar({ ids, large = false }: { ids?: string; large?: boolean }) {
  return (
    <div data-slot="header-bar" class={cn('flex w-fit items-center gap-2', large && 'max-w-84 min-w-0 flex-1 gap-1.5')}>
      <PalettePicker ids={ids} large={large} />
      <ModeSwitch large={large} />
    </div>
  )
}
