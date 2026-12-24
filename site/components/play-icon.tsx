import { Pause, Play } from 'lucide'
import { Icon } from '@/lib/icons'

const SIDES = [
  { icon: Pause, word: 'Pause' },
  { icon: Play, word: 'Play' },
] as const

export function PlayIcon({ words = false }: { words?: boolean }) {
  return (
    <span data-slot="play-icon">
      {SIDES.map(({ icon, word }) => (
        <span>
          <Icon node={icon} />
          {words ? <span data-play-word>{word}</span> : null}
        </span>
      ))}
    </span>
  )
}
