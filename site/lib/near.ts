import type { Listed } from '@/lib/lineage'
import type { Theme } from '@/lib/themes'
import { byWork, leadOf, type Neighbor, workPath } from '@/lib/works'
import { slugOfTag, type TaggedWork } from '../../src/core/names.ts'

export function insideOf(members: readonly TaggedWork[], listed: Listed): string[] {
  const slugs = members.flatMap((member) => member.tags.flatMap((tag) => slugOfTag(tag) ?? []))

  return [...new Set(slugs.flatMap((slug) => listed.get(slug)?.id ?? []))]
}

export function nearOf(themes: readonly Theme[], ids: readonly string[]): Neighbor[] {
  return byWork(themes).flatMap((shelf) =>
    shelf.work && ids.includes(shelf.work.id)
      ? [{ name: shelf.work.name, lead: leadOf(shelf), palettes: shelf.themes, path: workPath(shelf.work.id) }]
      : [],
  )
}
