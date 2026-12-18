import { SITES } from '../../core/booru-sites.ts'
import { KEY_SPAN } from '../../core/booru.ts'
import { frameCells, STRIP } from '../../core/picture-panel.ts'
import * as say from '../../messages/tui/find-screen.ts'
import { helpBadge, helpClose, tipsAll, tipsLead } from '../../messages/tui/help.ts'
import { cap } from '../keycaps.ts'
import { partsWidth } from '../line.ts'
import { SEP } from '../parts.ts'
import { progress } from '../pending.ts'
import { open } from '../style.ts'
import {
  B,
  clipParts,
  D,
  type FindLine,
  keyed,
  named,
  OK,
  type Part,
  PICTURE,
  reference,
  type Seen,
  siteColor,
  spin,
  TONED,
  WARN,
  width,
} from './draw.ts'
import { TUNE_THUMB } from './layout.ts'
import { layerOf, type Shown } from './types.ts'

export interface Foot {
  badge?: string
  lead?: Part[]
  keys?: [string, string][]
  right?: [string, string]
}

export const TIPS_FOOT: Foot = {
  badge: helpBadge(PICTURE),
  lead: [[tipsLead(), '']],
  keys: [['?', tipsAll()]],
  right: ['esc', helpClose()],
}

export function foot(line: FindLine, cols: number, spec: Foot): void {
  const keys = [...(spec.keys ?? [])]
  let lead = spec.lead
  let right = spec.right

  const size = () => {
    const segs = [...(lead ? [partsWidth(lead)] : []), ...keys.map(([k, l]) => width(cap(k)) + 1 + width(l))]

    const left =
      (spec.badge ? width(spec.badge) + 4 : 0) + segs.reduce((n, w) => n + w, 0) + 3 * Math.max(0, segs.length - 1)

    return left + (right ? 3 + width(cap(right[0])) + 1 + width(right[1]) : 0)
  }

  while (size() > cols) {
    if (keys.length > 2) {
      keys.splice(-2, 1)
    } else if (right) {
      right = undefined
    } else if (keys.length > 1) {
      keys.splice(-2, 1)
    } else {
      break
    }
  }

  if (lead && size() > cols) {
    lead = clipParts(lead, Math.max(0, partsWidth(lead) - (size() - cols) - 1))
  }

  let c = 0

  if (spec.badge) {
    c = line.put(0, ` ${spec.badge} `, open('pill')) + 2
  }

  const segs: Part[][] = [
    ...(lead ? [lead] : []),
    ...keys.map(([k, l]): Part[] => [
      [cap(k), B, undefined, keyed(k)],
      [` ${l}`, D, undefined, keyed(k)],
    ]),
  ]

  segs.forEach((seg, i) => {
    c = line.run(c + (i ? 3 : 0), seg)
  })

  if (right) {
    const key = keyed(right[0].split(' ')[0] ?? '')
    line.right(cols, [
      [cap(right[0]), B, undefined, key],
      [` ${right[1]}`, D, undefined, key],
    ])
  }
}

export function noteLine(lines: FindLine[], rows: number, cols: number, note: Part[] | undefined): number {
  if (!note) {
    return 0
  }

  return (lines[rows - 2]?.run(0, clipParts(note, cols - 1)) ?? 0) + 3
}

function mention(text: string, key: number, sgr: string): Part[] {
  const site = SITES[Math.floor(key / KEY_SPAN)]
  const ref = named(key)
  const at = text.indexOf(ref)

  if (!site || at === -1) {
    return [[text, sgr]]
  }

  const parts: Part[] = [
    [text.slice(0, at), sgr],
    ...reference(ref, sgr, site.pageUrl(key % KEY_SPAN), siteColor(site.ansi)),
    [text.slice(at + ref.length), sgr],
  ]

  return parts.filter(([part]) => part !== '')
}

export function transparent(shown: Shown): Part[] {
  if (shown.cut === 'on') {
    return [[`${say.cutOut()}${SEP}${say.percentTransparent(shown.clear)}`, OK]]
  }

  if (shown.cut === 'off') {
    return [[say.opaqueCutsWithX(), WARN]]
  }

  if (shown.cut === 'failed') {
    return [[`${say.opaque()}${SEP}${say.noCutOut()}`, WARN]]
  }

  return [shown.clear > 0 ? [say.percentTransparent(shown.clear), OK] : [say.opaque(), WARN]]
}

export function where(view: Seen): string {
  return view.site === 'all' ? say.anySite() : view.site
}

function queuedCount(view: Seen): string {
  return view.queue.length > 1 ? `${SEP}${say.queuedCount(view.queue.length - 1)}` : ''
}

export function failedOn(view: Seen, key: number): boolean {
  return view.work?.step === 'failed' && view.work.key === key
}

export function status(view: Seen, loading?: Part, spun = false): Part[] | undefined {
  const { work } = view
  const [installing] = view.queue

  if (view.hint) {
    return [[view.hint, OK]]
  }

  if (view.notice) {
    return [[view.notice.text, TONED[view.notice.tone]]]
  }

  if (work?.step === 'failed') {
    return [[say.failedRetry(work.reason, cap('enter')), TONED.error]]
  }

  const behind = installing === undefined ? '' : `${SEP}${say.installing()}${queuedCount(view)}`

  if (view.waiting !== undefined) {
    return [[`${say.slowDown(view.slow ?? view.site)}${SEP}${say.waitSeconds(view.waiting)}${behind}`, WARN]]
  }

  if (work?.step === 'fetch') {
    return mention(
      `${spin(view)} ${say.fetching(named(work.key))}${SEP}${progress(work.got, work.size)}${behind}`,
      work.key,
      WARN,
    )
  }

  if (work?.step === 'cut' && !spun) {
    return mention(`${spin(view)} ${say.cuttingOut(named(work.key))}${behind}`, work.key, WARN)
  }

  if (work?.step === 'prepare' && !spun) {
    return mention(`${spin(view)} ${say.preparing(named(work.key))}${behind}`, work.key, WARN)
  }

  if (installing !== undefined) {
    const closing = layerOf(view).on === 'closing' ? `${SEP}${say.closesWhenDone()}` : ''

    return mention(
      `${spin(view)} ${say.installingTo(view.palette, named(installing))}${queuedCount(view)}${closing}`,
      installing,
      WARN,
    )
  }

  if (loading) {
    return [loading]
  }

  if (view.saved) {
    return mention(view.saved.text, view.saved.key, OK)
  }

  if (view.note) {
    return [[view.note, D]]
  }

  return undefined
}

export function stageLabel(view: Seen): string {
  if (view.hunt?.step === 'rank') {
    return say.ranking()
  }

  if (view.hunt?.step === 'check') {
    return view.preset === 'cutouts' ? say.checkingPng() : say.loadingPreviews()
  }

  return say.fetchingPosts()
}

export function stageCount(view: Seen, gap: string): string {
  return view.hunt?.step === 'rank' ? `${gap}${view.hunt.done}/${view.hunt.total}` : ''
}

export function redrawing(view: Seen, key: number, lap = frameCells(TUNE_THUMB, STRIP.rows)): boolean {
  const { redraw } = view

  return redraw?.key === key && (!redraw.done || view.beat - redraw.from < lap / STRIP.step)
}

export function pictureBusy(view: Seen, key: number, lap?: number): boolean {
  const { work } = view

  return redrawing(view, key, lap) || (view.shown?.id !== key && work?.key === key && work.step !== 'failed')
}
