import { rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { artworkOf, creditLine, linksOf, pagesOf } from '../core/artists.ts'
import { need } from '../core/need.ts'
import { inert } from '../core/text.ts'
import { stem as fileStem } from '../core/theme.ts'
import { listing, writeAtomic } from '../store/edits.ts'
import { LOOK_SEP, lookName } from '../store/looks.ts'
import { CONF_FIT, CONF_HIDDEN, CONF_IMAGE, CONF_INCLUDE, CONF_OPACITY, CONF_OPTIONAL, CONF_POSITION } from './conf.ts'
import { canRemoveBackground } from './cutout.ts'
import { coloringOf, edgeLine, type Picture, type Rack, readText } from './store.ts'

function word(name: string): string {
  return name.replace(/\p{Bidi_Control}/gu, '').replace(/[\s,\p{Cc}]+/gu, '_') || '_'
}

function byline(picture: Picture): string {
  return (picture.artist ?? []).map(word).join(',')
}

function fromOf(picture: Picture): string {
  return inert(picture.from ?? '')
}

function creditLines(held: Picture): string[] {
  const page = artworkOf(held)
  const line = inert(creditLine(held) ?? '')

  return [
    ...(line ? [`# credit ${held.key} ${line}`] : []),
    ...(page ? [`# source ${held.key} ${page.label} ${page.url}`] : []),
    ...(held.artist ?? []).flatMap((name) => {
      const links = linksOf(pagesOf(held.profiles, name))

      return links.length > 0
        ? [`# profile ${held.key} ${word(name)} ${links.map((link) => `${link.kind} ${link.url}`).join(' ')}`]
        : []
    }),
  ]
}

export function confText(dir: string, rack: Rack): string {
  const at = rack.pictures.findIndex((picture) => picture.key === rack.active)
  const picture = need(rack.pictures[at], 'the active picture')
  const from = fromOf(picture)

  return [
    ...(picture.artist?.length ? [`# by ${byline(picture)}`] : []),
    ...(from ? [`# from ${from}`] : []),
    `# image ${picture.key} ${at + 1}/${rack.pictures.length}`,
    ...rack.pictures.map((held) =>
      [
        `# picture ${held.key} ${held.stem} ${held.fill} ${held.opacity} ${held.artist?.length ? byline(held) : '-'}`,
        fromOf(held),
      ]
        .filter(Boolean)
        .join(' '),
    ),
    ...rack.pictures.filter((held) => coloringOf(held) === 'original').map((held) => `# colors ${held.key} original`),
    ...rack.pictures.map((held) => edgeLine(dir, held, canRemoveBackground())),
    ...rack.pictures.flatMap(creditLines),
    ...imageLines(dir, picture),
    '',
  ].join('\n')
}

function imageLines(dir: string, picture: Picture): string[] {
  return [
    `${CONF_IMAGE} = ${join(dir, picture.fill)}`,
    `${CONF_FIT} = cover`,
    `${CONF_POSITION} = top-right`,
    `${CONF_OPACITY} = ${picture.opacity}`,
    `${CONF_INCLUDE} = ${CONF_OPTIONAL}${picture.stem}.tune.conf`,
    `${CONF_INCLUDE} = ${CONF_OPTIONAL}${picture.stem}.off.conf`,
    `${CONF_INCLUDE} = ${CONF_OPTIONAL}${CONF_HIDDEN}`,
  ]
}

function lookText(dir: string, picture: Picture): string {
  const from = fromOf(picture)

  return [
    ...(picture.artist?.length ? [`# by ${byline(picture)}`] : []),
    ...(from ? [`# from ${from}`] : []),
    ...imageLines(dir, picture),
    '',
  ].join('\n')
}

export const LOOK_CONF = /^[^:]+:[A-Za-z0-9._-]+\.conf$/

export function lookFile(name: string, key: string): string {
  return `${fileStem(lookName(name, key))}.conf`
}

export function writeLook(dir: string, name: string, picture: Picture): void {
  const path = join(dir, lookFile(name, picture.key))
  const text = lookText(dir, picture)

  if (readText(path) !== text) {
    writeAtomic(path, text)
  }
}

export function keepLooks(dir: string, name: string, rack: Rack | undefined): void {
  const head = `${fileStem(name)}${LOOK_SEP}`
  const held = new Map(rack?.pictures.map((picture) => [lookFile(name, picture.key), picture]))

  for (const file of listing(dir)) {
    if (!file.startsWith(head) || !LOOK_CONF.test(file)) {
      continue
    }

    const picture = held.get(file)

    if (picture) {
      writeLook(dir, name, picture)
    } else {
      rmSync(join(dir, file), { force: true })
    }
  }
}

const STRAY_AFTER = 24 * 60 * 60 * 1000

export function strays(dir: string, name: string, rack: Rack | undefined, now: number): string[] {
  const held = new Set(rack?.pictures.map((picture) => picture.stem))
  const head = `${fileStem(name)}.`

  return listing(dir).filter((file) => {
    const stem = file.slice(0, head.length + 8)

    if (!file.startsWith(head) || !/^[0-9a-f]{8}[.@]/.test(file.slice(head.length)) || held.has(stem)) {
      return false
    }

    try {
      return now - statSync(join(dir, file)).mtimeMs >= STRAY_AFTER
    } catch {
      return false
    }
  })
}
