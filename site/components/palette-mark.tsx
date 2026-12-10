import { markStyle } from '@/lib/marks'

export function PaletteMark({ colors, size = 'row' }: { colors?: readonly string[]; size?: 'row' | 'title' }) {
  return (
    <span
      aria-hidden="true"
      data-slot="palette-mark"
      data-size={size === 'title' ? 'title' : undefined}
      style={colors ? markStyle(colors) : undefined}
    />
  )
}
