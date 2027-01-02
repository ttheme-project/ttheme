import type { Hex } from '../../core/color.ts'
import { listOf } from '../../core/slots.ts'
import type { AppliedVersion } from '../../store/applied.ts'
import type { Kept } from './types.ts'

export function keptOf(versions: readonly AppliedVersion[], original: Hex[]): Kept[] {
  const kept = versions.toReversed().flatMap((version): Kept[] => {
    const one: Kept = { at: version.at, original: false, list: listOf(version.colors) }

    return one.at !== undefined || !same(one.list, original) ? [one] : []
  })

  const latest = kept[0]?.list
  const hide = latest !== undefined && same(latest, original)

  return [...kept, ...(hide ? [] : [{ at: undefined, original: true, list: original }])]
}

export function same(one: readonly Hex[], other: readonly Hex[]): boolean {
  return one.length === other.length && one.every((hex, i) => hex === other[i])
}
