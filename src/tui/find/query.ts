import { SITES } from '../../core/booru-sites.ts'
import { BLOCKS, unsigned } from '../../core/booru-terms.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { capped } from '../keycaps.ts'
import { partsWidth } from '../line.ts'
import { SEP } from '../parts.ts'
import { MARKS, open } from '../style.ts'
import { spanOf } from '../track.ts'
import { B, badge, D, type FindLine, lit, type Part, type Seen, trackParts, WARN, width } from './draw.ts'
import type { Query } from './types.ts'

export function tabs(line: FindLine, cols: number, view: Seen): void {
  const sites = [undefined, ...SITES]

  const labels = sites.map((site) => {
    const label = `${site?.name ?? 'all'}${site?.moved ? '*' : ''}`

    return site !== undefined && unsigned(site) ? `${label} ${MARKS.needed}` : label
  })

  const at = Math.max(
    0,
    sites.findIndex((site) => (site?.name ?? 'all') === view.site),
  )

  const target = spanOf(labels, at)
  const thumb = view.slides?.thumb('site', target) ?? target

  const strip = trackParts(labels, at, lit(view.siteAnsi), (tab) => ({ kind: 'site', tab }), {
    thumb,
    marked: MARKS.needed,
  })

  const fits = partsWidth(strip) <= cols
  line.run(0, fits ? strip : [badge(view)])
}

export function tagRow(line: FindLine, cols: number, view: Seen, accent: string): void {
  if (view.chips.length === 0) {
    return
  }

  const parts: Part[] = [['tags ', D]]
  let used = width('tags ')
  let left = view.chips.length

  for (const [i, chip] of view.chips.entries()) {
    const text = ` ${i + 1} ${chip.name} `

    if (used + width(text) + 1 > cols - 2) {
      break
    }

    parts.push([text, chip.on ? `${open('reverse')}${accent}` : D, undefined, { kind: 'chip', index: i }], [' ', ''])
    used += width(text) + 1
    left--
  }

  if (left > 0) {
    parts.push([`+${left}`, D])
  }

  line.run(0, parts)
}

export function query(line: FindLine, cols: number, view: Seen, accent: string): void {
  if (view.query) {
    const c = line.run(0, [
      ['⌕ ', accent],
      [view.query.text, ''],
      ['█', accent],
    ])

    if (!view.query.text) {
      line.put(c, capped(`${SEP}${say.queryAsk()}${view.tag ? SEP : ''}`) + view.tag, D)
    }

    return
  }

  const c = line.run(0, [
    ['⌕ ', accent, undefined, { kind: 'query' }],
    [view.tag || capped(say.noTagYet()), view.tag ? '' : D, undefined, { kind: 'query' }],
  ])

  const allowed = BLOCKS.filter((block) => !view.block.includes(block))
  const skipped = SITES.filter((site) => !view.enabled.includes(site.name)).map((site) => site.name)

  const state = [
    view.preset,
    ...(view.solo ? [say.stateSolo()] : []),
    view.order,
    ...(view.rating.join('+') === 'safe' ? [] : [view.rating.join('+')]),
    ...(allowed.length > 0 ? [say.stateAllows(allowed.join('+'))] : []),
    ...(view.narrow.size > 0 ? [say.stateMinSize(view.narrow.size)] : []),
    ...(view.narrow.score > 0 ? [say.stateMinScore(view.narrow.score)] : []),
    ...(view.narrow.png ? [say.statePng()] : []),
    ...(view.hide.length + view.hideTags.length > 0
      ? [say.stateHides([...view.hide, ...view.hideTags].join('+'))]
      : []),
    ...(skipped.length > 0 ? [say.stateAllSkips(skipped.join('+'))] : []),
  ]

  line.put(c, `  ${state.join('  ')}`, D)

  if (view.total > 0 || !view.hunt) {
    const counter: Part[] = [[`${view.tiles.length}/${view.checked}`, '']]

    if (view.checked < view.total) {
      counter.push([say.ofTotal(view.total), D])
    }

    line.right(cols, counter)
  }
}

export function suggestions(lines: FindLine[], { list, pick }: NonNullable<Query['suggest']>, accent: string): void {
  const sayOf = (item: (typeof list)[number]) => (item.count > 0 ? String(item.count) : (item.palette ?? '0'))
  const said = list.map(sayOf)
  const wide = Math.max(...list.map((item) => width(item.value)))
  const note = Math.max(7, ...said.map(width))
  list.forEach((item, i) => {
    const on = i === pick
    const line = lines[1 + i]
    line?.run(0, [
      [on ? '▸ ' : '  ', accent, undefined, { kind: 'suggest', index: i }],
      [item.value, on ? B + accent : '', undefined, { kind: 'suggest', index: i }],
    ])
    line?.right(2 + wide + 2 + note, [[sayOf(item), D]])
  })
}
