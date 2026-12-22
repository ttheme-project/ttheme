import { markStyle } from '@/lib/marks'

export function TabMark({
  colors,
  on = false,
  size = 'tab',
}: {
  colors?: readonly string[]
  on?: boolean
  size?: 'tab' | 'pick'
}) {
  return (
    <i
      aria-hidden="true"
      data-slot="tab-mark"
      data-tab-mark
      data-size={size === 'tab' ? undefined : size}
      data-on={on ? '' : undefined}
      style={colors ? markStyle(colors) : undefined}
    />
  )
}

export function TabMouth({ color, on }: { color: string; on: boolean }) {
  return <i aria-hidden="true" data-slot="tab-mouth" data-on={on ? '' : undefined} style={`--mark0:${color}`} />
}
