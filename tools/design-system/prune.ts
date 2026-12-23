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
  attributes: Map<string, string>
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
  const classes = new Set<string>()
  const marks = new Set(STATES)
  const attributes = new Map<string, string>()
  let text = ''

  const reader = new HTMLRewriter()
    .on('*', {
      element({ tagName, attributes: own }) {
        if (tagName.includes('-')) marks.add(tagName)

        for (const [name, raw] of own) {
          const value = decoded(raw)
          attributes.set(name, `${attributes.get(name) ?? ''}${value}\n`)

          if (name === 'class') for (const one of value.split(/\s+/)) classes.add(one)
          else if (name.startsWith('data-')) marks.add(name)

          if (name === 'data-slot') marks.add(`slot:${value}`)
        }
      },
    })
    .onDocument({
      text(part) {
        text += part.text
      },
    })

  for (const entry of readdirSync(components, { withFileTypes: true }))
    if (entry.isDirectory())
      reader.transform(
        readFileSync(join(components, entry.name, 'preview.html'), 'utf8').replace(
          /<(style|script)\b[\s\S]*?<\/\1>/g,
          '',
        ),
      )

  return { classes, marks, text: decoded(text), attributes }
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

const quoted = (value: string) =>
  [...value.matchAll(/"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g)]
    .map((found) => found[1] ?? found[2] ?? '')
    .join('')
    .replace(/\\([\da-f]{1,6})\s?/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)))

function drawnBy(css: string, { attributes }: Shown): string {
  const said = [attributes.get('placeholder'), attributes.get('value'), quoted(attributes.get('style') ?? '')]
  postcss.parse(css).walkDecls(/^(?:content|--.+)$/, ({ value }) => {
    said.push(quoted(value), ...[...value.matchAll(/attr\(\s*([\w-]+)/g)].map(([, name]) => attributes.get(name ?? '')))
  })

  return said.join('')
}

export function pruneFonts(project: string, faces: Face[], shown: Shown, css: string): Face[] {
  const points = new Set([...shown.text, ...drawnBy(css, shown)].map((char) => char.codePointAt(0) as number))
  const held = faces.filter((face) => !face.unicodeRange || covers(face.unicodeRange, points))
  const files = new Set(held.map((face) => face.file))

  for (const face of faces) if (!files.has(face.file)) rmSync(join(project, face.file), { force: true })

  return held
}
