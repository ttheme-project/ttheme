import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AtRule, Node, Root, Rule } from 'postcss'

const SITE = join(import.meta.dir, '../../site')
const { default: postcss } = (await import(Bun.resolveSync('postcss', SITE))) as typeof import('postcss')

const STATES = [
  'data-active',
  'data-apple',
  'data-at-end',
  'data-copied',
  'data-highlighted',
  'data-mode',
  'data-popup-open',
  'data-pressed',
  'data-runner',
  'data-setting',
  'data-theme',
  'data-window-mode',
]

interface Shown {
  classes: Set<string>
  marks: Set<string>
  text: string
}

const decoded = (text: string) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&#34;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')

export function shownIn(components: string): Shown {
  const html = readdirSync(components, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readFileSync(join(components, entry.name, 'preview.html'), 'utf8'))
    .join('\n')

  const text = decoded(html)

  return {
    classes: new Set([...text.matchAll(/\sclass="([^"]*)"/g)].flatMap((found) => (found[1] ?? '').split(/\s+/))),
    marks: new Set([
      ...STATES,
      ...[...text.matchAll(/\s(data-[\w-]+)(?=[\s=>])/g)].map((found) => found[1] as string),
      ...[...text.matchAll(/<([a-z]+-[\w-]+)/g)].map((found) => found[1] as string),
      ...[...text.matchAll(/data-slot="([\w-]+)"/g)].map((found) => `slot:${found[1]}`),
    ]),
    text,
  }
}

function closeOf(text: string, start: number): number {
  let depth = 0

  for (let at = start; at < text.length; at++) {
    if (text[at] === '\\') at++
    else if (text[at] === '(') depth++
    else if (text[at] === ')' && --depth === 0) return at
  }

  throw new Error(`unclosed ( in ${text}`)
}

function matches(selector: string, shown: Shown): boolean {
  let bare = ''

  for (let at = 0; at < selector.length; at++) {
    const pseudo = /^:(not|is|where|has)\(/.exec(selector.slice(at))

    if (selector[at] === '\\') {
      bare += selector.slice(at, at + 2)
      at++
    } else if (pseudo) {
      const open = at + pseudo[0].length - 1
      const close = closeOf(selector, open)
      const inner = postcss.list.comma(selector.slice(open + 1, close))

      if (pseudo[1] !== 'not' && !inner.some((one) => matches(one, shown))) return false
      at = close
    } else bare += selector[at]
  }

  if (/view-transition/.test(bare)) return false

  for (const [, slot] of bare.matchAll(/\[data-slot=["']?([\w-]+)/g)) if (!shown.marks.has(`slot:${slot}`)) return false

  for (const [, mark] of bare.matchAll(/\[(data-[\w-]+)/g)) if (!shown.marks.has(mark as string)) return false

  for (const [, tag] of bare.matchAll(/(?:^|[\s>+~])([a-z]+-[\w-]+)/g))
    if (!shown.marks.has(tag as string)) return false

  return true
}

function kept(selector: string, shown: Shown): boolean {
  const found = /^\.((?:\\.|[\w-])+)/.exec(selector)

  if (!found) return matches(selector, shown)
  const name = (found[1] as string).replace(/\\(.)/g, '$1')

  return shown.classes.has(name) || !/[:[(]/.test(name)
}

const holds = (node: Node): node is AtRule => node.type === 'atrule' && (node as AtRule).nodes !== undefined

function sweep(root: Root) {
  root.walkAtRules((rule) => {
    if (holds(rule) && rule.nodes?.length === 0) rule.remove()
  })
}

export function pruneCss(file: string, shown: Shown): [number, number] {
  const source = readFileSync(file, 'utf8')
  const root = postcss.parse(source)
  root.walkComments((comment) => {
    if (comment !== root.first) comment.remove()
  })
  root.walkRules((rule: Rule) => {
    const parent = rule.parent

    if (parent?.type === 'atrule' && (parent as AtRule).name.endsWith('keyframes')) return
    const live = rule.selectors.filter((selector) => kept(selector, shown))

    if (live.length === 0) rule.remove()
    else if (live.length < rule.selectors.length) rule.selectors = live
  })

  const rest = root.toString()
  root.walkAtRules(/^(?:-webkit-)?keyframes$/, (rule) => {
    if (rest.split(new RegExp(`(?<![\\w-])${rule.params}(?![\\w-])`)).length < 3) rule.remove()
  })
  root.walkAtRules('property', (rule) => {
    if (!rest.includes(`var(${rule.params}`)) rule.remove()
  })
  sweep(root)
  sweep(root)
  const result = root.toString()
  writeFileSync(file, result)

  return [source.length, result.length]
}

export interface Face {
  family: string
  file: string
  weight: string
  style: string
  unicodeRange?: string
}

function covers(range: string, points: Set<number>): boolean {
  return range.split(',').some((part) => {
    const [low = '', high = low] = part.trim().slice(2).split('-')
    const from = Number.parseInt(low.replaceAll('?', '0'), 16)
    const to = Number.parseInt(high.replaceAll('?', 'F'), 16)

    return [...points].some((point) => point >= from && point <= to)
  })
}

export function pruneFonts(project: string, faces: Face[], shown: Shown): Face[] {
  const words = shown.text.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, '')
  const points = new Set([...words].map((char) => char.codePointAt(0) as number))
  const held = faces.filter((face) => !face.unicodeRange || covers(face.unicodeRange, points))
  const files = new Set(held.map((face) => face.file))

  for (const face of faces) if (!files.has(face.file)) rmSync(join(project, face.file), { force: true })

  return held
}
