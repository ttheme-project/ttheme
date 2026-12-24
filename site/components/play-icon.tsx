import { Pause, Play } from 'lucide'
import { Icon } from '@/lib/icons'

export function PlayIcon() {
  return (
    <span aria-hidden="true" data-slot="play-icon">
      <Icon node={Pause} />
      <Icon node={Play} />
    </span>
  )
}
