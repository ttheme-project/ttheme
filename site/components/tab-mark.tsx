import { markStyle } from '@/lib/marks'

export function TabMark({ colors, on = false }: { colors?: readonly string[]; on?: boolean }) {
  return (
    <i
      aria-hidden="true"
      data-slot="tab-mark"
      data-tab-mark
      data-on={on ? '' : undefined}
      style={colors ? markStyle(colors) : undefined}
    />
  )
}

export function TabMouth({ color, on }: { color: string; on: boolean }) {
  return <i aria-hidden="true" data-slot="tab-mouth" data-on={on ? '' : undefined} style={`--mark0:${color}`} />
}
