import type { Theme } from '@/lib/themes'
import { ansiStyle } from '@/lib/works'

export function AnsiStrip({ theme, style, size }: { theme?: Theme; style?: string; size: 'chip' | 'menu' | 'fill' }) {
  return <i aria-hidden="true" data-slot="ansi-strip" data-size={size} style={theme ? ansiStyle(theme) : style} />
}
