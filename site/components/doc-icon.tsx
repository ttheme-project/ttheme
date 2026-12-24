import { type IconNode, Monitor, Paintbrush, Palette, SlidersHorizontal, Store, Terminal, Variable } from 'lucide'
import { Icon } from '@/lib/icons'
import type { DocIcon } from '@/lib/menu'

const DOC_ICONS: Record<DocIcon, { icon: IconNode; tone: string }> = {
  use: { icon: Palette, tone: 'text-(--a6)' },
  marketplaces: { icon: Store, tone: 'text-(--a7)' },
  make: { icon: Paintbrush, tone: 'text-(--a5)' },
  terminals: { icon: Monitor, tone: 'text-(--a4)' },
  commands: { icon: Terminal, tone: 'text-(--a2)' },
  settings: { icon: SlidersHorizontal, tone: 'text-(--a3)' },
  environment: { icon: Variable, tone: 'text-(--a1)' },
}

export function DocIconTile({ icon }: { icon: DocIcon }) {
  const { icon: node, tone } = DOC_ICONS[icon]

  return (
    <span aria-hidden="true" class={`grid size-10 flex-none place-items-center ${tone}`}>
      <Icon node={node} class="size-5.5" />
    </span>
  )
}
