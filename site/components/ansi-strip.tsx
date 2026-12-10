import type { Theme } from '@/lib/themes'
import { ansiStyle } from '@/lib/works'

export function AnsiStrip({
  theme,
  style,
  size = 'track',
}: {
  theme?: Theme
  style?: string
  size?: 'track' | 'chip' | 'menu' | 'fill'
}) {
  return (
    <i
      aria-hidden="true"
      data-slot="ansi-strip"
      data-size={size === 'track' ? undefined : size}
      style={theme ? ansiStyle(theme) : style}
    />
  )
}
