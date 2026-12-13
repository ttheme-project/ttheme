import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO = resolve(import.meta.dirname, '..', '..')

export type Ranges = [number, number][]

export type Lines = Record<string, Ranges>

export type Stamps = Record<string, string>

export interface WalkReach {
  fixture: string
  lines: Lines
  incomplete?: string
}

export interface ReachMap {
  version: 1
  tree: string
  env: Stamps
  dist: Stamps
  spans: Record<string, Ranges>
  bundled?: string[]
  harness?: Lines
  fixtures: Record<string, Lines>
  walks: Record<string, WalkReach>
}

export const OBSERVED_ZSH = /^shell\/(ttheme|preview|entry)\.zsh$|^shell\/(layer|preview|adapters)\/[^/]+\.zsh$/

export const RECORDER = [
  'typeset -gA __pt_seen',
  'exec {__pt_fd}>>$PT_REACH/zsh.$$',
  'TRAPDEBUG() {',
  '  emulate -L zsh',
  '  local at=${funcfiletrace[1]:-}',
  '  [[ -n $at && -z ${__pt_seen[$at]} ]] || return 0',
  '  __pt_seen[$at]=1',
  '  print -r -u $__pt_fd -- $at 2>/dev/null',
  '}',
  '',
].join('\n')

export function zshShim(zsh: string): string {
  return [
    'if [ -n "$PT_REACH" ] && [ "$1" = -fc ]; then',
    '  script=$2',
    '  shift 2',
    `  exec '${zsh}' -fc "source \\"\\$PT_RECORDER\\"; $script" "$@"`,
    'fi',
    `exec '${zsh}' "$@"`,
  ].join('\n')
}

export const STARTED = [
  'if (process.env.PT_REACH && process.env.NODE_V8_COVERAGE) {',
  "  require('node:fs').writeFileSync(",
  "    require('node:path').join(process.env.NODE_V8_COVERAGE, `started-${process.pid}`),",
  "    process.argv[1] ?? '',",
  '  )',
  '}',
  '',
].join('\n')

const hash = (bytes: string | Buffer) => createHash('sha1').update(bytes).digest('hex')

const B64 = new Int8Array(128).fill(-1)

for (const [i, ch] of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').entries()) {
  B64[ch.charCodeAt(0)] = i
}

function decode(mappings: string): number[][] {
  const lines: number[][] = []
  let src = 0
  let line = 0

  for (const text of mappings.split(';')) {
    const row: number[] = []
    let col = 0

    for (const segment of text.split(',')) {
      if (segment === '') {
        continue
      }

      const values: number[] = []
      let value = 0
      let shift = 0

      for (let i = 0; i < segment.length; i++) {
        const digit = B64[segment.charCodeAt(i)] ?? -1
        value += (digit & 31) * 2 ** shift

        if (digit & 32) {
          shift += 5
        } else {
          values.push(value % 2 === 1 ? -Math.floor(value / 2) : value / 2)
          value = 0
          shift = 0
        }
      }

      col += values[0] ?? 0

      if (values.length >= 4) {
        src += values[1] ?? 0
        line += values[2] ?? 0
        row.push(col, src, line)
      }
    }

    lines.push(row)
  }

  return lines
}

function lineStarts(text: string): number[] {
  const starts = [0]

  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1)
    }
  }

  return starts
}

function lineAt(starts: number[], offset: number): number {
  let lo = 0
  let hi = starts.length - 1

  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1

    if ((starts[mid] ?? 0) <= offset) {
      lo = mid
    } else {
      hi = mid - 1
    }
  }

  return lo
}

type Origin = (offset: number) => [string, number] | undefined

function bundleOrigin(bundle: string, map: string): Origin {
  const text = readFileSync(bundle, 'utf8')
  const starts = lineStarts(text)
  const parsed = JSON.parse(readFileSync(map, 'utf8')) as { sources: string[]; mappings: string }
  const sources = parsed.sources.map((source) => relative(REPO, resolve(resolve(bundle, '..'), source)))
  const rows = decode(parsed.mappings)

  return (offset) => {
    let line = lineAt(starts, offset)
    let col = offset - (starts[line] ?? 0)

    for (; line >= 0; line--, col = Number.POSITIVE_INFINITY) {
      const row = rows[line] ?? []
      let found = -1

      for (let i = 0; i < row.length; i += 3) {
        if ((row[i] ?? 0) > col) {
          break
        }

        found = i
      }

      if (found >= 0) {
        const source = sources[row[found + 1] ?? 0]

        return source === undefined ? undefined : [source, (row[found + 2] ?? 0) + 1]
      }
    }

    return undefined
  }
}

function plainOrigin(file: string, repoFile: string): Origin {
  const starts = lineStarts(readFileSync(file, 'utf8'))

  return (offset) => [repoFile, lineAt(starts, offset) + 1]
}

export interface Index {
  byHash: Map<string, string>
  origins: Map<string, Origin>
  spans: Map<string, Set<string>>
  bundled: string[]
}

export function bundledSources(map = join(REPO, 'bin', 'ttheme.js.map')): string[] {
  const parsed = JSON.parse(readFileSync(map, 'utf8')) as { sources: string[] }

  return parsed.sources.map((source) => relative(REPO, resolve(REPO, 'bin', source)))
}

export function indexRepo(): Index {
  const files = [
    'shell/ttheme.zsh',
    'shell/preview.zsh',
    'shell/entry.zsh',
    'shell/entry.js',
    'bin/ttheme.js',
    ...['layer', 'preview', 'adapters'].flatMap((dir) =>
      readdirSync(join(REPO, 'shell', dir)).map((name) => `shell/${dir}/${name}`),
    ),
  ]

  const byHash = new Map(files.map((file) => [hash(readFileSync(join(REPO, file))), file]))

  const origins = new Map<string, Origin>([
    ['bin/ttheme.js', bundleOrigin(join(REPO, 'bin', 'ttheme.js'), join(REPO, 'bin', 'ttheme.js.map'))],
    ['shell/entry.js', plainOrigin(join(REPO, 'shell', 'entry.js'), 'shell/entry.js')],
  ])

  return { byHash, origins, spans: new Map(), bundled: bundledSources() }
}

interface V8Range {
  startOffset: number
  endOffset: number
  count: number
}

interface V8Script {
  url: string
  functions: { ranges: V8Range[] }[]
}

function covered(script: V8Script, origin: Origin, index: Index, into: Map<string, Set<number>>): void {
  const plus: [string, number, number][] = []
  const zero: [string, number, number][] = []

  for (const fn of script.functions) {
    fn.ranges.forEach((range, i) => {
      const a = origin(range.startOffset)
      const b = origin(Math.max(range.startOffset, range.endOffset - 1))

      if (!a || !b || a[0] !== b[0] || b[1] < a[1]) {
        return
      }

      ;(range.count > 0 ? plus : zero).push([a[0], a[1], b[1]])

      if (i === 0) {
        const spans = index.spans.get(a[0]) ?? new Set<string>()
        spans.add(`${a[1]}:${b[1]}`)
        index.spans.set(a[0], spans)
      }
    })
  }

  const run = new Map<string, Set<number>>()

  for (const [file, s, e] of plus) {
    const lines = run.get(file) ?? new Set<number>()

    for (let line = s; line <= e; line++) {
      lines.add(line)
    }

    run.set(file, lines)
  }

  for (const [file, s, e] of zero) {
    const lines = run.get(file)

    for (let line = s + 1; line < e; line++) {
      lines?.delete(line)
    }
  }

  for (const [file, lines] of run) {
    const all = into.get(file) ?? new Set<number>()

    for (const line of lines) {
      all.add(line)
    }

    into.set(file, all)
  }
}

export interface Harvest {
  lines: Map<string, Set<number>>
  incomplete: string[]
}

function repoFileOf(index: Index, path: string, seen: Map<string, string | undefined>): string | undefined {
  if (!seen.has(path)) {
    seen.set(path, existsSync(path) && statSync(path).isFile() ? index.byHash.get(hash(readFileSync(path))) : undefined)
  }

  return seen.get(path)
}

export function harvest(dir: string, index: Index): Harvest {
  const lines = new Map<string, Set<number>>()
  const incomplete: string[] = []
  const seen = new Map<string, string | undefined>()
  const zshDir = join(dir, 'zsh')
  const nodeDir = join(dir, 'node')

  for (const name of existsSync(zshDir) ? readdirSync(zshDir) : []) {
    for (const entry of readFileSync(join(zshDir, name), 'utf8').split('\n')) {
      const at = entry.lastIndexOf(':')
      const line = Number(entry.slice(at + 1))

      if (at <= 0 || !Number.isInteger(line)) {
        continue
      }

      const file = repoFileOf(index, entry.slice(0, at), seen)

      if (file && OBSERVED_ZSH.test(file)) {
        const set = lines.get(file) ?? new Set<number>()
        set.add(line)
        lines.set(file, set)
      }
    }
  }

  const names = existsSync(nodeDir) ? readdirSync(nodeDir) : []

  for (const name of names) {
    if (name.startsWith('started-')) {
      const pid = name.slice('started-'.length)
      const script = readFileSync(join(nodeDir, name), 'utf8')
      const file = script ? repoFileOf(index, resolve(script), seen) : undefined

      if (file && index.origins.has(file) && !names.some((other) => other.startsWith(`coverage-${pid}-`))) {
        incomplete.push(`node ${pid} running ${file} wrote no coverage`)
      }

      continue
    }

    if (!name.endsWith('.json')) {
      continue
    }

    const report = JSON.parse(readFileSync(join(nodeDir, name), 'utf8')) as { result?: V8Script[] }

    for (const script of report.result ?? []) {
      if (!script.url.startsWith('file:')) {
        continue
      }

      const file = repoFileOf(index, fileURLToPath(script.url), seen)
      const origin = file ? index.origins.get(file) : undefined

      if (origin) {
        covered(script, origin, index, lines)
      }
    }
  }

  return { lines, incomplete }
}

export function reachDirs(dir: string) {
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(join(dir, 'zsh'), { recursive: true })
  mkdirSync(join(dir, 'node'), { recursive: true })

  return { PT_REACH: join(dir, 'zsh'), NODE_V8_COVERAGE: join(dir, 'node') }
}

export function ranges(lines: Set<number>): Ranges {
  const sorted = [...lines].sort((a, b) => a - b)
  const out: Ranges = []

  for (const line of sorted) {
    const last = out.at(-1)

    if (last && line === last[1] + 1) {
      last[1] = line
    } else {
      out.push([line, line])
    }
  }

  return out
}

export function linesOf(harvested: Map<string, Set<number>>): Lines {
  return Object.fromEntries([...harvested].map(([file, set]) => [file, ranges(set)]))
}

export function spansOf(index: Index): Record<string, Ranges> {
  return Object.fromEntries(
    [...index.spans].map(([file, spans]) => [
      file,
      [...spans].map((span) => span.split(':').map(Number) as [number, number]).sort((a, b) => a[0] - b[0]),
    ]),
  )
}

export function git(args: string[], env: Record<string, string> = {}): string {
  const proc = Bun.spawnSync(['git', ...args], { cwd: REPO, env: { ...process.env, ...env } })

  if (proc.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${proc.stderr.toString()}`)
  }

  return proc.stdout.toString().trim()
}

export function snapshotTree(): string {
  const index = resolve(REPO, git(['rev-parse', '--git-path', 'index']))
  const temp = `${index}.parity-${process.pid}`
  writeFileSync(temp, readFileSync(index))

  try {
    git(['add', '-A'], { GIT_INDEX_FILE: temp })

    return git(['write-tree'], { GIT_INDEX_FILE: temp })
  } finally {
    rmSync(temp, { force: true })
  }
}

export function mapPath(): string {
  return resolve(REPO, git(['rev-parse', '--git-common-dir']), 'ttheme-parity-reach.json')
}

export function distHashes() {
  const root = join(REPO, 'dist')
  const out: Stamps = {}

  const walk = (dir: string) => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, item.name)

      if (item.isDirectory()) {
        walk(path)
      } else {
        out[relative(REPO, path)] = hash(readFileSync(path))
      }
    }
  }

  if (existsSync(root)) {
    walk(root)
  }

  return out
}

export function environment(node: string, zsh: string) {
  const version = (argv: string[]) => Bun.spawnSync(argv).stdout.toString().trim()

  return {
    platform: process.platform,
    bun: Bun.version,
    node: version([node, '--version']),
    zsh: version([zsh, '--version']),
  }
}

export function readMap(): ReachMap | undefined {
  const path = mapPath()

  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as ReachMap) : undefined
}

export function writeMap(map: ReachMap): string {
  const path = mapPath()
  writeFileSync(`${path}.tmp`, JSON.stringify(map))
  renameSync(`${path}.tmp`, path)

  return path
}
