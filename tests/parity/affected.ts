import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { parse as parseToml, type TomlValue } from 'smol-toml'
import {
  blockAt,
  exportedAs,
  importsOf,
  insideFunction,
  isBuiltin,
  type Module,
  packageOf,
  parseModule,
  reexportsOf,
  references,
  resolveImport,
  sideEffects,
} from './blocks.ts'
import { tools } from './home.ts'
import {
  bundledSources,
  distHashes,
  environment,
  git,
  type Lines,
  OBSERVED_ZSH,
  type Ranges,
  REPO,
  type ReachMap,
  ranges,
  readMap,
  snapshotTree,
  writeMap,
} from './reach.ts'

export type Touch = { line: number } | { after: number }

export interface Change {
  file: string
  status: string
  touches: Touch[]
}

export interface Texts {
  before: (file: string) => string | undefined
  after: (file: string) => string | undefined
}

export type Verdict = { full: string; every: string[] } | { walks: Map<string, string> }

interface Hunk {
  a: number
  n: number
  b: number
  m: number
}

type Probe = (lines: Lines | undefined) => boolean

interface Target {
  file: string
  line: number
}

const IGNORED = [
  /^site\//,
  /^docs\//,
  /^\.github\//,
  /^\.claude\//,
  /^\.agents\//,
  /^\.githooks\//,
  /\.test\.ts$/,
  /^tests\/screens\//,
  /(^|\/)\.DS_Store$/,
  /^(AGENTS|CHANGELOG|CONTRIBUTING|README|SECURITY|HACKING)\.md$/,
  /(^|\/)AGENTS\.md$/,
  /^shell\/check\.zsh$/,
  /^tools\//,
  /^\.oxlintrc\.json$/,
  /^biome\.jsonc?$/,
  /^schemas\//,
]

const READERS: [RegExp, string][] = [[/^skills\//, 'src/store/agent-skills.ts']]

const PARITY_TASKS = ['build', 'bin:build', 'parity']

const RUNTIME_FIELDS = ['name', 'version', 'type', 'bin', 'main', 'exports', 'imports', 'engines', 'dependencies']

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

interface MiseTask {
  run?: TomlValue
  depends?: TomlValue
  env?: TomlValue
  dir?: TomlValue
  extends?: TomlValue
}

interface MiseFile {
  tools?: TomlValue
  env?: TomlValue
  settings?: TomlValue
  task_templates?: TomlValue
  tasks?: { [name: string]: MiseTask }
}

function bundledPackages(bundled: Set<string>): Set<string> {
  const out = new Set<string>()

  for (const file of bundled) {
    for (const match of file.matchAll(/node_modules\/((?:@[^/]+\/)?[^/]+)\//g)) {
      out.add(match[1] ?? '')
    }
  }

  return out
}

function lockVersions(text: string, pkg: string): string {
  const escaped = pkg.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

  return [...text.matchAll(new RegExp(`": \\["${escaped}@([^"]+)"`, 'g'))]
    .map((match) => match[1] ?? '')
    .sort((a, b) => a.localeCompare(b))
    .join(' ')
}

function configChange(ctx: Context, change: Change): string | undefined | false {
  const before = ctx.texts.before(change.file) ?? ''
  const after = ctx.texts.after(change.file) ?? ''

  const same = (pick: (text: string) => string) => {
    try {
      return pick(before) === pick(after)
    } catch {
      return false
    }
  }

  switch (change.file) {
    case 'mise.toml':
      return same((text) => {
        const toml = parseToml(text) as MiseFile
        const tasks = toml.tasks ?? {}

        return JSON.stringify([
          toml.tools,
          toml.env,
          toml.settings,
          toml.task_templates,
          PARITY_TASKS.map((name) => {
            const task = tasks[name] ?? {}

            return [task.run, task.depends, task.env, task.dir, task.extends]
          }),
        ])
      })
        ? undefined
        : 'mise.toml changes the tools or the tasks parity runs'
    case 'package.json':
      return same((text) => {
        const json = JSON.parse(text) as { [key: string]: Json }

        return JSON.stringify(RUNTIME_FIELDS.map((field) => json[field]))
      })
        ? undefined
        : 'package.json changes a field the CLI reads or ships'
    case 'bun.lock': {
      const moved = [...bundledPackages(ctx.bundled)].find(
        (pkg) => lockVersions(before, pkg) !== lockVersions(after, pkg),
      )

      return moved ? `bun.lock moves ${moved}, which the CLI bundles` : undefined
    }

    default:
      return false
  }
}

export function harnessFiles(): Set<string> {
  const transpiler = new Bun.Transpiler({ loader: 'ts' })
  const seen = new Set<string>()

  const queue = readdirSync(join(REPO, 'tests', 'parity'))
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
    .map((name) => join(REPO, 'tests', 'parity', name))

  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) {
      continue
    }

    seen.add(file)

    if (!file.endsWith('.ts')) {
      continue
    }

    for (const { path } of transpiler.scanImports(readFileSync(file, 'utf8'))) {
      const next = resolve(dirname(file), path)

      if (path.startsWith('.') && existsSync(next)) {
        queue.push(next)
      }
    }
  }

  return new Set([...seen].map((file) => relative(REPO, file)))
}

export function hunks(from: string, to: string, file: string): Hunk[] {
  return git(['diff', '-U0', '--no-renames', '--no-color', from, to, '--', file])
    .split('\n')
    .flatMap((line) => {
      const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line)

      return match
        ? [{ a: Number(match[1]), n: Number(match[2] ?? 1), b: Number(match[3]), m: Number(match[4] ?? 1) }]
        : []
    })
}

export function touchesOf(list: Hunk[]): Touch[] {
  return list.flatMap<Touch>((h) =>
    h.n === 0 ? [{ after: h.a }] : Array.from({ length: h.n }, (_, i) => ({ line: h.a + i })),
  )
}

function translateLine(line: number, list: Hunk[]): number[] {
  let shift = 0

  for (const h of list) {
    if (h.n === 0) {
      if (line <= h.a) {
        break
      }

      shift += h.m
      continue
    }

    if (line < h.a) {
      break
    }

    if (line < h.a + h.n) {
      return h.m > 0 ? Array.from({ length: h.m }, (_, i) => h.b + i) : [h.b, h.b + 1]
    }

    shift += h.m - h.n
  }

  return [line + shift]
}

export function translate(touches: Touch[], list: Hunk[]): Touch[] {
  return touches.flatMap<Touch>((touch) => {
    if ('line' in touch) {
      return translateLine(touch.line, list).map((line) => ({ line }))
    }

    const x = translateLine(touch.after, list)
    const y = translateLine(touch.after + 1, list)

    if (x.length === 1 && y.length === 1 && y[0] === (x[0] ?? 0) + 1) {
      return [{ after: x[0] ?? 0 }]
    }

    const all = [...x, ...y]
    const lo = Math.min(...all)
    const hi = Math.max(...all)

    return Array.from({ length: hi - lo + 1 }, (_, i) => ({ line: lo + i }))
  })
}

export function zshBodies(text: string): Ranges {
  const lines = text.split('\n')
  const out: Ranges = []

  for (let i = 0; i < lines.length; i++) {
    if (!/^[A-Za-z_][\w:.+-]*\(\) \{\s*$/.test(lines[i] ?? '')) {
      continue
    }

    const end = lines.findIndex((line, j) => j > i && line === '}')

    if (end < 0) {
      break
    }

    out.push([i + 1, end + 1])
    i = end
  }

  return out
}

const overlaps = (list: Ranges | undefined, lo: number, hi: number) => (list ?? []).some(([x, y]) => x <= hi && y >= lo)

function outside(list: Ranges | undefined, bodies: Ranges): boolean {
  return (list ?? []).some(([x, y]) => {
    for (let line = x; line <= y; line++) {
      if (!bodies.some(([s, e]) => line > s && line <= e)) {
        return true
      }
    }

    return false
  })
}

const touchedLines = (touches: Touch[]) =>
  touches.flatMap((touch) => ('line' in touch ? [touch.line] : [touch.after, touch.after + 1]))

interface Edge {
  file: string
  imported: string
  local: string
  re: boolean
}

export class Atlas {
  readonly bundled: Set<string>
  readonly known: Set<string>
  readonly harness: Set<string>
  readonly tree: string
  private readonly texts = new Map<string, string | undefined>()
  private readonly modules = new Map<string, Module | null>()
  private edges: Map<string, Edge[]> | undefined

  constructor(map: ReachMap, harness: Set<string>) {
    this.tree = map.tree
    this.harness = harness
    this.bundled = new Set(map.bundled ?? bundledSources())
    this.known = new Set(git(['ls-tree', '-r', '--name-only', map.tree]).split('\n'))
  }

  text(file: string): string | undefined {
    if (!this.texts.has(file)) {
      this.texts.set(file, this.known.has(file) ? show(this.tree, file) : undefined)
    }

    return this.texts.get(file)
  }

  module(file: string): Module | undefined {
    if (!this.modules.has(file)) {
      const text = this.text(file)
      this.modules.set(file, text === undefined ? null : (parseModule(file, text) ?? null))
    }

    return this.modules.get(file) ?? undefined
  }

  private index(): Map<string, Edge[]> {
    if (this.edges) {
      return this.edges
    }

    const edges = new Map<string, Edge[]>()

    const files = [...new Set([...this.bundled, ...this.harness])].filter(
      (file) => file.startsWith('src/') && file.endsWith('.ts'),
    )

    for (const file of files) {
      const module = this.module(file)

      if (!module) {
        continue
      }

      const add = (source: string, imported: string, local: string, re: boolean) => {
        const target = resolveImport(file, source, (f) => this.known.has(f))

        if (target) {
          edges.set(target, [...(edges.get(target) ?? []), { file, imported, local, re }])
        }
      }

      for (const spec of importsOf(module)) {
        add(spec.source, spec.imported, spec.local, false)
      }

      for (const spec of reexportsOf(module)) {
        add(spec.source, spec.imported, spec.local, true)
      }
    }

    this.edges = edges

    return edges
  }

  importers(file: string, outward: string): { file: string; local: string }[] {
    const out: { file: string; local: string }[] = []
    const exports: { file: string; outward: string }[] = [{ file, outward }]
    const seen = new Set<string>()

    for (let next = exports.pop(); next !== undefined; next = exports.pop()) {
      const key = `${next.file} ${next.outward}`

      if (seen.has(key)) {
        continue
      }

      seen.add(key)

      for (const edge of this.index().get(next.file) ?? []) {
        if (edge.imported !== next.outward && edge.imported !== '*') {
          continue
        }

        if (edge.re) {
          exports.push({ file: edge.file, outward: edge.local === '*' ? next.outward : edge.local })
        } else {
          out.push({ file: edge.file, local: edge.local })
        }
      }
    }

    return out
  }
}

class Context {
  readonly atlas: Atlas
  readonly texts: Texts
  private readonly after = new Map<string, boolean>()

  constructor(atlas: Atlas, texts: Texts) {
    this.atlas = atlas
    this.texts = texts
  }

  get bundled(): Set<string> {
    return this.atlas.bundled
  }

  rModule(file: string): Module | undefined {
    return this.atlas.module(file)
  }

  exists(file: string): boolean {
    if (this.atlas.known.has(file)) {
      return true
    }

    if (!this.after.has(file)) {
      this.after.set(file, this.texts.after(file) !== undefined)
    }

    return this.after.get(file) ?? false
  }

  importers(file: string, outward: string): { file: string; local: string }[] {
    return this.atlas.importers(file, outward)
  }
}

function readers(ctx: Context, file: string, names: string[]): Target[] | string {
  const queue = names.map((name) => ({ file, name }))
  const seen = new Set<string>()
  const targets: Target[] = []

  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const key = `${next.file} ${next.name}`

    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    const module = ctx.rModule(next.file)

    if (!module) {
      return `${next.file} does not parse as it was when the map was recorded`
    }

    for (const line of references(module, next.name)) {
      if (insideFunction(module, line)) {
        targets.push({ file: next.file, line })
        continue
      }

      const block = blockAt(module, line)

      if (block?.kind === 'other') {
        return `${next.name} is read at load by ${next.file}:${line}`
      }

      if (block && (block.kind === 'value' || block.kind === 'class' || block.kind === 'function')) {
        queue.push(...block.names.map((name) => ({ file: next.file, name })))
      }
    }

    for (const outward of exportedAs(module, next.name)) {
      for (const importer of ctx.importers(next.file, outward)) {
        queue.push({ file: importer.file, name: importer.local })
      }
    }
  }

  return targets
}

function newSource(ctx: Context, file: string, source: string): string | undefined {
  if (!ctx.bundled.has(file) || isBuiltin(source)) {
    return undefined
  }

  if (source.startsWith('.')) {
    const target = resolveImport(file, source, (f) => ctx.exists(f))

    return target && ctx.bundled.has(target) ? undefined : `${file} brings ${target ?? source} into the CLI`
  }

  const pkg = packageOf(source)

  return [...ctx.bundled].some((s) => s.startsWith(`node_modules/${pkg}/`))
    ? undefined
    : `${file} brings the package ${pkg} into the CLI`
}

function droppedSource(ctx: Context, file: string, source: string): string | undefined {
  if (!ctx.bundled.has(file) || isBuiltin(source)) {
    return undefined
  }

  const target = source.startsWith('.') ? resolveImport(file, source, (f) => ctx.exists(f)) : undefined
  const module = target ? ctx.rModule(target) : undefined

  return module && !sideEffects(module) ? undefined : `${file} stops importing ${source}, which may run code at load`
}

function jsTargets(ctx: Context, change: Change): Target[] | string {
  const { file } = change
  const beforeText = change.status === 'A' ? undefined : ctx.texts.before(file)
  const afterText = change.status === 'D' ? undefined : ctx.texts.after(file)
  const before = beforeText === undefined ? undefined : parseModule(file, beforeText)
  const after = afterText === undefined ? undefined : parseModule(file, afterText)

  if ((beforeText !== undefined && !before) || (afterText !== undefined && !after)) {
    return `${file} does not parse`
  }

  const was = new Map((before?.blocks ?? []).map((block) => [block.key, block]))
  const now = new Map((after?.blocks ?? []).map((block) => [block.key, block]))
  const targets: Target[] = []

  for (const key of new Set([...was.keys(), ...now.keys()])) {
    const x = was.get(key)
    const y = now.get(key)
    const block = y ?? x

    if (!block || (x && y && x.text === y.text) || block.kind === 'type') {
      continue
    }

    if (block.kind === 'other') {
      return `${file}:${block.first} runs at load, in every CLI run`
    }

    if (block.kind === 'import' || block.kind === 'export') {
      const problem =
        block.source === undefined
          ? undefined
          : y && !x
            ? newSource(ctx, file, block.source)
            : x && !y
              ? droppedSource(ctx, file, block.source)
              : undefined

      if (problem) {
        return problem
      }

      continue
    }

    if (!x || !y) {
      if (block.kind === 'value' && !block.pure) {
        return `${file} ${x ? 'drops' : 'adds'} ${block.names.join(', ')}, computed at load`
      }

      continue
    }

    if (!x.pure || !y.pure) {
      return `${file} changes ${block.names.join(', ')}, computed at load`
    }

    const module = ctx.rModule(file)
    const recorded = module?.blocks.find((b) => b.key === key)

    if (!module || !recorded) {
      return `${file}: ${key} is not where it was when the map was recorded`
    }

    const lines = touchedLines(change.touches).filter((line) => line >= recorded.first && line <= recorded.last)
    let atTop = lines.length === 0

    for (const line of lines) {
      if (insideFunction(module, line)) {
        targets.push({ file, line })
      } else {
        atTop = true
      }
    }

    if (atTop) {
      const read = readers(ctx, file, recorded.names)

      if (!Array.isArray(read)) {
        return read
      }

      targets.push(...read)
    }
  }

  return targets
}

const hits =
  (targets: Target[]): Probe =>
  (lines) =>
    targets.some((target) => overlaps(lines?.[target.file], target.line, target.line))

export function judge(map: ReachMap, changes: Change[], texts: Texts, atlas: Atlas): Verdict {
  const ctx = new Context(atlas, texts)
  const { harness } = atlas
  const walks = new Map<string, string>()
  const every: string[] = []
  const probes: { file: string; probe: Probe }[] = []

  for (const [name, walk] of Object.entries(map.walks)) {
    if (walk.incomplete) {
      walks.set(name, `recorded incompletely: ${walk.incomplete}`)
    }
  }

  for (const change of changes) {
    const { file } = change

    if (IGNORED.some((pattern) => pattern.test(file))) {
      continue
    }

    if (file.startsWith('tests/parity/') || file.startsWith('tests/compat/')) {
      every.push(`${file} is part of the harness`)
      continue
    }

    if (OBSERVED_ZSH.test(file)) {
      if (change.status !== 'M') {
        every.push(`${file} was ${change.status === 'A' ? 'added' : 'removed'}`)
        continue
      }

      const bodies = zshBodies(atlas.text(file) ?? '')

      for (const touch of change.touches) {
        const at = 'line' in touch ? touch.line : touch.after
        const body = bodies.find(([s, e]) => ('line' in touch ? at > s && at <= e : at >= s && at + 1 <= e))
        probes.push({
          file,
          probe: body
            ? (lines) => overlaps(lines?.[file], body[0] + 1, body[1])
            : (lines) => outside(lines?.[file], bodies),
        })
      }

      continue
    }

    const js = file === 'shell/entry.js' || (file.endsWith('.ts') && (file.startsWith('src/') || harness.has(file)))

    if (js) {
      const reached = ctx.bundled.has(file) || file === 'shell/entry.js' || harness.has(file)

      if (!reached && change.status !== 'A') {
        continue
      }

      if (!map.harness && harness.has(file)) {
        every.push(`${file} is part of the harness`)
        continue
      }

      const targets = jsTargets(ctx, change)

      if (!Array.isArray(targets)) {
        every.push(targets)
      } else if (targets.length > 0) {
        probes.push({ file, probe: hits(targets) })
      }

      continue
    }

    if (file.startsWith('tests/') && !harness.has(file)) {
      continue
    }

    const reader = READERS.find(([pattern]) => pattern.test(file))?.[1]

    if (reader) {
      const ran = [
        map.harness,
        ...Object.values(map.fixtures),
        ...Object.values(map.walks).map((walk) => walk.lines),
      ].some((lines) => (lines?.[reader]?.length ?? 0) > 0)

      if (ran) {
        every.push(`${file} is read by ${reader}, which ran`)
      }

      continue
    }

    const config = configChange(ctx, change)

    if (config === undefined) {
      continue
    }

    if (config) {
      every.push(config)
      continue
    }

    every.push(`${file} is read by the walk but not traced`)
  }

  for (const { file, probe } of probes) {
    if (map.harness && probe(map.harness)) {
      every.push(`the harness itself runs what changed in ${file}`)
    }
  }

  if (every.length > 0) {
    return { full: every[0] ?? '', every }
  }

  const fixtures = new Set(
    Object.entries(map.fixtures).flatMap(([key, lines]) => (probes.some(({ probe }) => probe(lines)) ? [key] : [])),
  )

  for (const [name, walk] of Object.entries(map.walks)) {
    if (walks.has(name)) {
      continue
    }

    const hit = probes.find(({ probe }) => probe(walk.lines))

    if (fixtures.has(walk.fixture)) {
      walks.set(name, `changed where its fixture's setup ran`)
    } else if (hit) {
      walks.set(name, `${hit.file} changed where it ran`)
    }
  }

  return { walks }
}

function show(tree: string, file: string): string | undefined {
  const proc = Bun.spawnSync(['git', 'show', `${tree}:${file}`], { cwd: REPO })

  return proc.exitCode === 0 ? proc.stdout.toString() : undefined
}

function changesBetween(from: string, to: string): Change[] {
  return git(['diff', '--no-renames', '--name-status', from, to])
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status = '', file = ''] = line.split('\t')

      return { file, status, touches: status === 'M' ? touchesOf(hunks(from, to, file)) : [] }
    })
}

export function affected(map: ReachMap): Verdict {
  if (!git(['cat-file', '-t', map.tree]).startsWith('tree')) {
    return { full: `the tree the map was recorded on, ${map.tree}, is gone`, every: [] }
  }

  const { node, zsh } = tools()
  const now = new Map(Object.entries(environment(node, zsh)))
  const was = new Map(Object.entries(map.env))
  const moved = [...new Set([...now.keys(), ...was.keys()])].find((key) => now.get(key) !== was.get(key))

  if (moved) {
    return { full: `${moved} is ${now.get(moved)} now, ${was.get(moved)} when the map was recorded`, every: [] }
  }

  const dist = distHashes()
  const built = Object.keys({ ...dist, ...map.dist }).filter((file) => dist[file] !== map.dist[file])

  if (built.length > 0) {
    return { full: `build writes ${built.length} files into dist/ differently, ${built[0]} first`, every: [] }
  }

  const tree = snapshotTree()
  const atlas = new Atlas(map, harnessFiles())

  return judge(
    map,
    changesBetween(map.tree, tree),
    { before: (file) => atlas.text(file), after: (file) => show(tree, file) },
    atlas,
  )
}

export function chosen(walks: Map<string, string>) {
  const pairs = [...walks.keys()].map((name) => name.split(' '))

  return {
    terms: [...new Set(pairs.map(([term = '']) => term))],
    journeys: [...new Set(pairs.map(([, journey = '']) => journey))],
  }
}

function kindOf(reason: string): string {
  if (reason.includes('part of the harness')) {
    return 'a harness file (tests/parity, tests/compat)'
  }

  if (reason.includes('harness itself runs')) {
    return 'code the harness itself runs'
  }

  if (reason.includes('runs at load') || reason.includes('read at load')) {
    return 'a TS statement that runs at load'
  }

  if (reason.includes('computed at load')) {
    return 'a TS value computed by a call at load'
  }

  if (reason.includes('into the CLI') || reason.includes('stops importing')) {
    return 'a module entering or leaving the CLI'
  }

  if (reason.includes(' was added') || reason.includes(' was removed')) {
    return 'a traced zsh file added or removed'
  }

  if (reason.includes('not where it was') || reason.includes('does not parse')) {
    return 'code moved or unparsable since the map'
  }

  return reason.replace(/ is read by the walk but not traced$/, ' (not traced)')
}

function history(map: ReachMap, count: number, verbose: boolean): void {
  const atlas = new Atlas(map, harnessFiles())
  const total = Object.keys(map.walks).length

  const commits = git([
    'log',
    '--format=%H %s',
    `-n${count}`,
    'origin/main',
    '--invert-grep',
    '-E',
    '--grep=^(site|release): ',
  ])
    .split('\n')
    .filter(Boolean)

  const tally = { none: 0, full: 0, some: 0, fraction: 0 }
  const reasons = new Map<string, number>()

  const clean = {
    ...map,
    walks: Object.fromEntries(Object.entries(map.walks).map(([k, w]) => [k, { ...w, incomplete: undefined }])),
  }

  for (const entry of commits) {
    const sha = entry.slice(0, 40)
    const subject = entry.slice(41)
    let changes: Change[]

    try {
      changes = changesBetween(`${sha}^`, sha).map((change) => {
        if (change.status !== 'M' || !(OBSERVED_ZSH.test(change.file) || /\.(ts|js)$/.test(change.file))) {
          return change
        }

        return atlas.text(change.file) === undefined
          ? { ...change, status: 'D' }
          : { ...change, touches: translate(change.touches, hunks(`${sha}^`, map.tree, change.file)) }
      })
    } catch {
      continue
    }

    const verdict = judge(
      clean,
      changes,
      { before: (file) => show(`${sha}^`, file), after: (file) => show(sha, file) },
      atlas,
    )

    if ('full' in verdict) {
      tally.full++
      tally.fraction += 1

      for (const kind of new Set(verdict.every.map(kindOf))) {
        reasons.set(kind, (reasons.get(kind) ?? 0) + 1)
      }

      if (verbose) {
        console.log(`full  ${sha.slice(0, 8)} ${subject.slice(0, 60)} — ${verdict.every.join('; ')}`)
      }
    } else if (verdict.walks.size === 0) {
      tally.none++

      if (verbose) {
        console.log(`none  ${sha.slice(0, 8)} ${subject.slice(0, 60)}`)
      }
    } else {
      const { terms, journeys } = chosen(verdict.walks)
      tally.some++
      tally.fraction += (terms.length * journeys.length) / total

      if (verbose) {
        console.log(`${String(terms.length * journeys.length).padStart(4)}  ${sha.slice(0, 8)} ${subject.slice(0, 60)}`)
      }
    }
  }

  const relevant = tally.full + tally.some
  console.log(
    `${commits.length} commits: ${tally.none} walk nothing, ${tally.full} walk everything, ${tally.some} walk a part; the ${relevant} that walk anything walk ${Math.round((100 * tally.fraction) / Math.max(1, relevant))}% of the ${total} walks on average`,
  )

  for (const [reason, n] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 14)) {
    console.log(`  ${String(n).padStart(3)}  ${reason}`)
  }
}

function harnessReach(lcov: string, base: string): Lines {
  const out: Lines = {}
  let file: string | undefined
  let run = new Set<number>()

  const flush = () => {
    if (file === undefined || !file.endsWith('.ts') || /^(tests\/parity|node_modules|\.\.)\//.test(file)) {
      return
    }

    const module = parseModule(file, readFileSync(join(REPO, file), 'utf8'))
    const lines = new Set<number>()

    for (const line of run) {
      const inner = module?.functions
        .filter(([s, e]) => s <= line && line <= e)
        .sort((a, b) => a[1] - a[0] - (b[1] - b[0]))[0]

      if (inner) {
        for (let at = inner[0]; at <= inner[1]; at++) {
          lines.add(at)
        }
      }
    }

    if (lines.size > 0) {
      out[file] = ranges(lines)
    }
  }

  for (const line of lcov.split('\n')) {
    if (line.startsWith('SF:')) {
      flush()
      file = relative(REPO, resolve(base, line.slice(3)))
      run = new Set()
    } else if (line.startsWith('DA:')) {
      const [at = '0', count = '0'] = line.slice(3).split(',')

      if (Number(count) > 0) {
        run.add(Number(at))
      }
    }
  }

  flush()

  return out
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean', default: false },
      verbose: { type: 'boolean', short: 'v', default: false },
      base: { type: 'string' },
    },
  })

  const map = readMap()

  if (!map) {
    console.error('no reach map yet — record one with mise run parity:record')
    process.exit(2)
  }

  if (positionals[0] === 'history') {
    history(map, Number(positionals[1] ?? 300), values.verbose)
  } else if (positionals[0] === 'harness') {
    const lcov = positionals[1] ?? ''
    const tree = snapshotTree()

    if (tree !== map.tree) {
      console.error(
        `the map was recorded on ${map.tree}, the working tree is ${tree} now, so the harness's coverage cannot join it`,
      )
      process.exit(1)
    }

    map.harness = harnessReach(readFileSync(lcov, 'utf8'), values.base ?? dirname(lcov))
    console.log(`recorded what the harness itself ran: ${Object.keys(map.harness).length} files, into ${writeMap(map)}`)
  } else {
    const verdict = affected(map)

    if (values.json) {
      console.log(JSON.stringify('full' in verdict ? verdict : { walks: Object.fromEntries(verdict.walks) }, null, 2))
    } else if ('full' in verdict) {
      console.log(`every walk: ${verdict.every.join('; ')}`)
    } else {
      console.log(`${verdict.walks.size} of ${Object.keys(map.walks).length} walks`)

      for (const [name, why] of verdict.walks) {
        console.log(`  ${name}: ${why}`)
      }
    }
  }
}
