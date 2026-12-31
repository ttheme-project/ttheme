import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, loadavg } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { colorless } from '../../src/terminals/osc.ts'
import { pending } from '../../src/tui/pending.ts'
import { warn } from '../annotate.ts'
import {
  BASH_GAPS,
  cellValue,
  type Column,
  explained,
  type Facts,
  type Gap,
  glob,
  journeyOrder,
  KINDS,
  lacking,
  merged,
  owed,
  readCompat,
  readGaps,
  readTable,
  SPEC,
  specOf,
  staleMeasures,
  type Table,
  tableOf,
  unmeasured,
  writeTable,
} from './facts.ts'
import { build, type Fixture, reap, restore, shims, termsOf, twin, workDir } from './home.ts'
import { type Journey, JOURNEYS, walks } from './journeys.ts'
import { App, SETTLES } from './model.ts'
import { probe, type Recorder } from './probe.ts'
import { fingerprint, nameOf, type Part, partition, readTimes, unsplit, type Walk, weigh } from './shards.ts'
import { CAPABILITIES, type Capability, REFERENCE, type Term, TERMS } from './terms.ts'

const REPO = join(import.meta.dirname, '..', '..')
const AGAIN = Math.max(1, Math.floor(availableParallelism() / 4))
const TIMES = `/tmp/ttheme-parity-${process.getuid?.() ?? 0}.tsv`

const { values } = parseArgs({
  options: {
    update: { type: 'boolean', default: false },
    only: { type: 'string', multiple: true },
    journey: { type: 'string', multiple: true },
    keep: { type: 'boolean', default: false },
    verbose: { type: 'boolean', short: 'v', default: false },
    show: { type: 'string', multiple: true },
    shard: { type: 'string', default: '1/1' },
    balance: { type: 'string', default: TIMES },
    times: { type: 'string', default: TIMES },
    slots: { type: 'string', default: String(availableParallelism() * 4) },
    shell: { type: 'string', default: 'zsh' },
  },
})

const split = (list: string[] | undefined) => list?.flatMap((item) => item.split(',')).filter(Boolean)

const [k = 0, of = 0] = /^\d{1,3}\/\d{1,3}$/.test(values.shard) ? values.shard.split('/').map(Number) : []

if (k < 1 || k > of) {
  console.error(`--shard takes k/N, the kth of N shards, not ${values.shard}`)
  process.exit(2)
}

if (of > 1 && values.update) {
  console.error('--shard walks a share of a whole run and takes no --update')
  process.exit(2)
}

const shell = values.shell === 'bash' ? 'bash' : 'zsh'

if (shell !== values.shell || (shell === 'bash' && values.update)) {
  console.error('--shell takes zsh or bash, and bash is held to the facts --update records in zsh')
  process.exit(2)
}

const known = termsOf(shell)
const among = [...new Set(split(values.only) ?? known)] as Term[]
const unknown = among.find((term) => !known.includes(term))

if (unknown !== undefined) {
  console.error(`unknown terminal ${unknown} — one of ${known.join(', ')}`)
  process.exit(2)
}

const named = split(values.journey)
const lost = named?.find((id) => !JOURNEYS.some((journey) => journey.id === id))

if (lost !== undefined) {
  console.error(`no journey named ${lost} — one of ${JOURNEYS.map((j) => j.id).join(', ')}`)
  process.exit(2)
}

const asked = JOURNEYS.filter((journey) => !named || named.includes(journey.id))
const times = readTimes(values.balance)

const all = weigh(
  among.flatMap((term) => asked.flatMap((journey) => (walks(term, journey.id) ? [{ term, journey: journey.id }] : []))),
  times,
)

if (all.length === 0) {
  console.error(
    `no walk of ${asked.map((j) => j.id).join(', ') || 'any journey'} in ${among.join(', ') || 'any terminal'}`,
  )
  process.exit(2)
}

const parts = partition(all, of, Number(values.slots))
const wrong = unsplit(all, parts)

if (wrong.length > 0) {
  console.error(`the ${of} shards split the ${all.length} walks wrong:\n${wrong.join('\n')}`)
  process.exit(1)
}

const mine = parts[k - 1] as Part

if (mine.walks.length === 0) {
  console.log(`parity ok — shard ${k}/${of} has no walk of the ${all.length}`)
  process.exit(0)
}

const pairs = new Set(mine.walks.map(nameOf))
const terms = among.filter((term) => mine.lanes.has(term))
const journeys = asked.filter((journey) => mine.walks.some((walk) => walk.journey === journey.id))
const picked = (term: Term, id: string) => pairs.has(`${term} ${id.split('.')[0]}`)

journeyOrder(JOURNEYS.map((j) => j.id))

const screens = new Map<string, string>()
const shows = split(values.show) ?? []
const journals = new Map<string, string[]>()
const wanted: Facts = {}
const needs = new Map<string, readonly Capability[]>()

const live = Boolean(process.stdout.isTTY) && process.env.TERM !== 'dumb'
const line = await pending()
const clock = performance.now()
const progress = { phase: '', done: 0, total: 0, latest: '' }
const running = new Set<string>()

function seconds(since = clock): string {
  return `${((performance.now() - since) / 1000).toFixed(1)}s`
}

function describe(): string {
  const { phase, done, total, latest } = progress
  const detail = total - done <= 3 && running.size > 0 ? `waiting on ${[...running].join(', ')}` : latest

  return `${phase} ${done}/${total}${detail ? `  ${detail}` : ''}  ${seconds()}`
}

function begin(phase: string, total: number): void {
  Object.assign(progress, { phase, done: 0, total, latest: '' })

  if (live) {
    line.set(describe())
  } else {
    console.log(describe().toLowerCase())
  }
}

function step(latest: string): void {
  progress.done++
  progress.latest = latest

  if (live) {
    line.set(describe())
  }
}

const beat = setInterval(
  () => {
    if (live) {
      line.set(describe())
    } else if (progress.done < progress.total) {
      console.log(describe().toLowerCase())
    }
  },
  live ? 1000 : 10000,
)

beat.unref()

const old = readTable()
const bashGaps = shell === 'bash' ? readGaps(BASH_GAPS) : []
const gaps = [...readGaps(), ...bashGaps]

function strays(term: Term, seen: Facts, within: string): string[] {
  return [...new Set([...Object.keys(seen), ...old.keys()])].filter((id) => {
    if (!id.startsWith(within)) {
      return false
    }

    const value = seen[id] ?? '-'

    return (
      (old.has(id) && value !== cellValue(old, id, term) && !explained(bashGaps, term, id, [])) ||
      (wanted[id] !== undefined && value !== wanted[id] && explained(gaps, term, id, needs.get(id) ?? []) === undefined)
    )
  })
}

const recorder: Recorder = { wanted, needs, screens, shows, say: (text) => line.say(text) }

const stopped: string[] = []
const spent = { walks: 0, ms: 0, restore: 0, load: loadavg()[0] ?? 0, marks: [] as [string, number][] }
const walked = new Map<string, number>()

interface Cpu {
  busy: number
  total: number
}

function cpuNow(): (Cpu & { running: number }) | undefined {
  try {
    const stat = readFileSync('/proc/stat', 'utf8')
    const ticks = (stat.split('\n')[0] ?? '').trim().split(/\s+/).slice(1).map(Number)
    const total = ticks.reduce((sum, n) => sum + n, 0)

    return {
      busy: total - (ticks[3] ?? 0) - (ticks[4] ?? 0),
      total,
      running: Number(/^procs_running (\d+)$/m.exec(stat)?.[1] ?? 0),
    }
  } catch {
    return undefined
  }
}

const cpu = { from: undefined as Cpu | undefined, to: undefined as Cpu | undefined, running: [] as number[] }

const sampler = setInterval(() => {
  const now = cpu.from && !cpu.to ? cpuNow() : undefined

  if (now) {
    cpu.running.push(now.running)
  }
}, 250)

sampler.unref()

function timing(lanes: number): void {
  const at = (n: number) => `${(n / 1000).toFixed(1)}s`
  const ms = (n: number) => `${Math.round(n)} ms`
  const done = performance.now()
  const phases = spent.marks.map(([label, from], i) => `${label} ${at((spent.marks[i + 1]?.[1] ?? done) - from)}`)
  const each = Math.max(1, spent.walks)
  const broken = [...SETTLES.broken].sort((a, b) => a - b)
  const p95 = broken[Math.floor(0.95 * (broken.length - 1))] ?? 0
  const longest = broken.at(-1) ?? 0

  const used =
    cpu.from && cpu.to && cpu.to.total > cpu.from.total
      ? ` · cpu ${Math.round((100 * (cpu.to.busy - cpu.from.busy)) / (cpu.to.total - cpu.from.total))}% busy while walking, ${(cpu.running.reduce((sum, n) => sum + n, 0) / Math.max(1, cpu.running.length)).toFixed(1)} running on average`
      : ''

  const load = `load ${spent.load.toFixed(1)} → ${(loadavg()[0] ?? 0).toFixed(1)} on ${availableParallelism()} cores${used}`

  console.log(tint('2', `timing  ${phases.join(' · ')} · ${lanes} lanes · ${load}`))
  console.log(
    tint(
      '2',
      `walks   ${spent.walks}, ${at(spent.ms / each)} each: restore ${ms(spent.restore / each)}, settling ${at(SETTLES.ms / each)} over ${(SETTLES.count / each).toFixed(1)} settles, ${at(SETTLES.quiet / each)} of it the quiet window, ${SETTLES.skipped} skipped`,
    ),
  )
  console.log(
    tint(
      '2',
      broken.length === 0
        ? 'quiet   no silence broke once the prompt was back and nothing tracked was pending'
        : `quiet   ${broken.length} silences broke once the prompt was back and nothing tracked was pending: longest ${ms(longest)}, 95th percentile ${ms(p95)}, ${broken.filter((gap) => gap > 150).length} over 150 ms`,
    ),
  )
}

function whole(): boolean {
  const missed = [...pairs].filter((name) => !walked.has(name))
  const strays = [...walked.keys()].filter((name) => !pairs.has(name))

  if (missed.length > 0 || strays.length > 0) {
    console.error(
      `\nshard ${k}/${of} did not walk exactly its share:${missed.map((name) => `\n  never walked ${name}`).join('')}${strays.map((name) => `\n  walked ${name}, another shard's`).join('')}`,
    )
    process.exitCode = 1

    return false
  }

  if (of > 1) {
    console.log(
      `shard ${k}/${of}: walked all ${pairs.size} of its walks; the ${of} shards split the ${all.length} walks with no gap and no overlap (split ${fingerprint(parts)}, ${times.size > 0 ? `balanced on the times in ${values.balance}` : 'every walk weighed the same, with no times to balance on'})`,
    )
  }

  return true
}

function noneStopped(): boolean {
  if (stopped.length > 0) {
    console.error(
      `\na job stopped on a tab's terminal, which only a background job touching it does:\n${stopped.join('\n')}`,
    )
    process.exitCode = 1
  }

  return stopped.length === 0
}

async function walk(fixture: Fixture, journey: Journey, brisk: boolean): Promise<Facts> {
  const name = `${fixture.term} ${journey.id}`
  running.add(name)
  const from = performance.now()
  await restore(fixture)
  spent.restore += performance.now() - from
  const facts: Facts = {}
  const app = new App(fixture.term, fixture.place)
  const extra: App[] = []
  app.brisk = brisk && !journey.patient

  try {
    await journey.run(probe(app, fixture, journey, facts, extra, recorder))
  } catch (error) {
    facts[`${journey.id}.error`] = (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? 'error'
    wanted[`${journey.id}.error`] = '-'

    if (values.verbose) {
      line.say(`${fixture.term} ${journey.id}: ${error instanceof Error ? error.message : String(error)}`)
    }
  } finally {
    for (const one of [app, ...extra]) {
      stopped.push(...(await one.close()).map((job) => `${name}: ${job}`))
    }

    journals.set(name, app.journal)

    running.delete(name)
    spent.walks++
    spent.ms += performance.now() - from

    if (!walked.has(name)) {
      walked.set(name, performance.now() - from)
    }
  }

  return facts
}

async function pool<T, R>(items: readonly T[], limit: number, each: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const at = next++
        out[at] = await each(items[at] as T)
      }
    }),
  )

  return out
}

const MARK = { same: '✓', lacks: '○', gap: '–', changed: '!', broken: '✗' } as const

type Mark = keyof typeof MARK

const RANK: readonly Mark[] = ['same', 'lacks', 'gap', 'changed', 'broken']

const TINT: Record<Mark, string> = { same: '32', lacks: '32', gap: '2', changed: '33', broken: '31' }

const SHORT: Partial<Record<Term, string>> = {
  alacritty: 'alac',
  'windows-terminal': 'wt',
  konsole: 'kons',
  'terminal-app': 'tapp',
}

const colors = {
  out: live && !colorless(),
  err: Boolean(process.stderr.isTTY) && process.env.TERM !== 'dumb' && !colorless(),
}

function tint(code: string, text: string, to: keyof typeof colors = 'out'): string {
  return colors[to] && code && text ? `\x1b[${code}m${text}\x1b[0m` : text
}

function columns(rows: string[][]): number[] {
  return (rows[0] ?? []).map((_, at) => Math.max(...rows.map((row) => (row[at] ?? '').length)) + 2)
}

interface Change {
  column: Column
  id: string
  before: string
  cell: string
}

interface Unexplained {
  term: Term
  id: string
  value: string
  spec: string
}

function section(title: string, code: string, rows: string[][]): void {
  if (rows.length === 0) {
    return
  }

  const widths = columns(rows)
  console.error(`\n${tint(code, title, 'err')}`)

  for (const row of rows) {
    console.error(`  ${row.map((cell, at) => (at < row.length - 1 ? cell.padEnd(widths[at] ?? 0) : cell)).join('')}`)
  }
}

function report(fresh: Table, old: Table): boolean {
  const used = new Set<Gap>()
  const changed: Change[] = []
  const unexplained: Unexplained[] = []
  const notes: string[] = []
  const status = new Map<string, Mark>()
  const counts = new Map<string, number>()

  const worse = (key: string, mark: Mark) => {
    if (RANK.indexOf(mark) > RANK.indexOf(status.get(key) ?? 'same')) {
      status.set(key, mark)
    }
  }

  const count = (term: Term, label: string) => {
    counts.set(`${term}\t${label}`, (counts.get(`${term}\t${label}`) ?? 0) + 1)
  }

  for (const id of new Set([...fresh.keys(), ...old.keys()])) {
    const journey = id.split('.')[0] ?? ''
    const spec = fresh.has(id) ? specOf(fresh, id) : 'gone'
    const known = old.get(id)

    if (known !== undefined && specOf(old, id) !== spec) {
      changed.push({ column: SPEC, id, before: specOf(old, id), cell: spec })

      for (const term of terms) {
        worse(`${journey} ${term}`, 'changed')
      }
    }

    if (!fresh.has(id)) {
      continue
    }

    for (const term of terms) {
      const value = cellValue(fresh, id, term)
      const key = `${journey} ${term}`
      const before = known ? cellValue(old, id, term) : old.size > 0 ? '(new)' : undefined

      if (before !== undefined && before !== value) {
        const gap = explained(bashGaps, term, id, [])

        if (gap) {
          used.add(gap)
          worse(key, 'gap')
        } else {
          worse(key, 'changed')
          changed.push({ column: term, id, before, cell: value })
        }
      }

      if (!owed(fresh, id, term)) {
        continue
      }

      const gap = explained(gaps, term, id, needs.get(id) ?? [])

      if (!gap) {
        worse(key, 'broken')
        unexplained.push({ term, id, value, spec })
        continue
      }

      used.add(gap)
      const capability = lacking(gap)
      worse(key, capability ? 'lacks' : 'gap')
      count(term, capability ? `@${capability}` : gap.kind)
      notes.push(`${term} ${id}: ${value} (spec ${spec}) — ${capability ? `@${capability}` : gap.kind}: ${gap.reason}`)
    }
  }

  const complete = journeys.length === JOURNEYS.length
  const walked = (id: string) => journeys.some((journey) => journey.id === id.split('.')[0])
  const ids = [...new Set([...fresh.keys(), ...old.keys()])]
  const wide: string[][] = []
  const stale: Gap[] = []

  for (const gap of gaps.filter((g) => terms.includes(g.term))) {
    if (lacking(gap)) {
      if (complete && !used.has(gap)) {
        stale.push(gap)
      }

      continue
    }

    const covered = ids.filter((id) => glob(gap.fact, id))

    const idle = covered.filter(
      (id) =>
        fresh.has(id) && !(owed(fresh, id, gap.term) && explained(gaps, gap.term, id, needs.get(id) ?? []) === gap),
    )

    if (!used.has(gap) && (covered.length > 0 ? covered.every(walked) : complete)) {
      stale.push(gap)
    } else if (idle.length > 0) {
      wide.push([
        gap.term,
        gap.fact,
        `${idle.slice(0, 3).join(' ')}${idle.length > 3 ? ` and ${idle.length - 3} more` : ''}`,
      ])
    }
  }

  const meets = (term: Term, journey: Journey) => RANK.indexOf(status.get(`${journey.id} ${term}`) ?? 'same') <= 1
  const walkedIn = (term: Term) => journeys.filter((journey) => walks(term, journey.id))
  const labels = [...Object.keys(CAPABILITIES).map((capability) => `@${capability}`), ...KINDS]
  const lead = Math.max(...journeys.map((j) => j.id.length), ...labels.map((label) => label.length)) + 2
  const room = live ? process.stdout.columns || Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY
  const spaced = (names: string[], gap: number) => names.map((name) => Math.max(name.length, 5) + gap)
  const roomy = spaced(terms, 2)
  const wideOut = lead + roomy.reduce((sum, width) => sum + width, 0) <= room
  const names = wideOut ? [...terms] : terms.map((term) => SHORT[term] ?? term)
  const widths = wideOut ? roomy : spaced(names, 1)

  const row = (head: string, cells: [string, string][], code = '') =>
    `${tint(code, head.padEnd(lead))}${cells.map(([text, tone], at) => `${tint(tone, text)}${' '.repeat(Math.max(0, (widths[at] ?? 0) - text.length))}`).join('')}`.trimEnd()

  console.log(
    row(
      'journey',
      names.map((name) => [name, '1'] as [string, string]),
      '1',
    ),
  )

  for (const journey of journeys) {
    console.log(
      row(
        journey.id,
        terms.map((term) => {
          const mark = status.get(`${journey.id} ${term}`) ?? 'same'

          return walks(term, journey.id) ? [MARK[mark], TINT[mark]] : ['', '']
        }),
      ),
    )
  }

  console.log(tint('2', '─'.repeat(lead + widths.reduce((sum, width) => sum + width, 0))))
  console.log(
    row(
      'meets',
      terms.map((term) => {
        const all = walkedIn(term)
        const n = all.filter((journey) => meets(term, journey)).length

        return [`${n}/${all.length}`, n === all.length ? TINT.same : ''] as [string, string]
      }),
    ),
  )

  for (const label of labels) {
    console.log(
      row(
        label,
        terms.map((term) => {
          const n = counts.get(`${term}\t${label}`) ?? 0

          return [n ? String(n) : '', label === 'layer' ? TINT.changed : TINT.gap] as [string, string]
        }),
      ),
    )
  }

  const everywhere = journeys.filter((journey) => terms.every((term) => meets(term, journey)))

  const whole = everywhere.filter((journey) =>
    terms.every((term) => (status.get(`${journey.id} ${term}`) ?? 'same') === 'same'),
  )

  console.log(
    `\n${everywhere.length}/${journeys.length} journeys meet the spec in every terminal${terms.length < TERMS.length ? ' walked' : ''}, ${whole.length} with nothing missing`,
  )
  const short = terms.filter((term, at) => names[at] !== term)
  console.log(
    tint(
      '2',
      [
        `\n${MARK.same} meets the spec  ${MARK.lacks} meets it but for a capability the terminal lacks  ${MARK.gap} explained in gaps.tsv  ${MARK.changed} a fact changed  ${MARK.broken} unexplained`,
        'meets: journeys ✓ or ○; @capability: facts a capability the terminal lacks explains; cannot, layer, deferred: facts gaps.tsv explains',
        '  cannot    the terminal cannot express it',
        '  layer     ttheme could close it',
        '  deferred  left out on purpose',
        `the spec: what each look in journeys.ts says the tab shows; a screen is ${REFERENCE}'s, approved with --update`,
        ...(short.length > 0 ? [short.map((term) => `${SHORT[term]} ${term}`).join('  ')] : []),
      ].join('\n'),
    ),
  )
  const compat = readCompat()

  const open = terms.flatMap((term): [string, string[]][] => {
    const cases = unmeasured(compat, term)

    if (cases === undefined) {
      return [[term, ['every case — the model follows its source']]]
    }

    return cases.length > 0 ? [[term, cases]] : []
  })

  if (open.length > 0) {
    const width = Math.max(...open.map(([term]) => term.length)) + 2
    console.log(
      '\nthe model assumes these, since mise run compat left them ? or skip, on the Mac and in --linux alike:',
    )

    for (const [term, cases] of open) {
      const lines = cases.reduce<string[]>((out, id) => {
        const last = out.at(-1)

        if (last !== undefined && 2 + width + last.length + 1 + id.length <= room) {
          out[out.length - 1] = `${last} ${id}`
        } else {
          out.push(id)
        }

        return out
      }, [])

      lines.forEach((text, at) => {
        console.log(`  ${(at === 0 ? term : '').padEnd(width)}${text}`)
      })
    }
  }

  const aged = (staleMeasures() ?? []).filter(({ row }) => terms.includes(row.term as Term))

  if (aged.length > 0) {
    const width = Math.max(...aged.map(({ row }) => row.term.length)) + 2
    console.log(
      `\ncompat measured these before their terminal's own files last changed — mise run compat --update again:`,
    )

    for (const { row, since } of aged) {
      const shown = since.slice(0, 3).map((line) => line.split(' ')[0])
      const more = since.length > shown.length ? ` and ${since.length - shown.length} more` : ''
      console.log(
        `  ${row.term.padEnd(width)}${row.expect}.tsv, ${row.version} on ${row.measured} at ${row.commit}; since: ${shown.join(' ')}${more}`,
      )
    }
  }

  if (values.verbose) {
    console.log('')

    for (const note of notes) {
      console.log(`  ${note}`)
    }
  }

  for (const { column, id } of [...changed, ...unexplained.map(({ term, id }) => ({ column: term, id }))]) {
    const match = /^([\w-]+)\.([\w-]+)\.text$/.exec(id)

    if (column === SPEC || !match) {
      continue
    }

    const [, journey, label] = match
    const mine = screens.get(`${column} ${journey}.${label}`)
    const theirs = screens.get(`${REFERENCE} ${journey}.${label}`)

    if (mine !== undefined) {
      console.error(
        `${column === REFERENCE ? '' : `\n--- spec (${REFERENCE}) ${journey}.${label}\n${theirs ?? '(not run)'}`}\n--- ${column} ${journey}.${label}\n${mine}`,
      )
    }
  }

  const ok = changed.length + unexplained.length + wide.length + stale.length === 0

  if (!ok && values.verbose) {
    for (const [key, journal] of journals) {
      if (journal.length > 0) {
        console.error(`${key}: ${journal.join('  ')}`)
      }
    }
  }

  section(
    shell === 'bash'
      ? 'changed facts — bash tabs show something else than zsh tabs, fix each, or give it a reason in tests/parity/gaps-bash.tsv'
      : 'changed facts — mise run parity --update records them once they are right',
    TINT.changed,
    changed.map(({ column, id, before, cell }) => [column, id, `${before} → ${cell}`]),
  )
  section(
    'unexplained — fix each, or give it a reason in tests/parity/gaps.tsv',
    TINT.broken,
    unexplained.map(({ term, id, value, spec }) => [term, id, `${value}, spec ${spec}`]),
  )
  section('loose gaps — narrow each in tests/parity/gaps.tsv to the facts it explains', TINT.changed, wide)
  section(
    'stale gaps — remove them from tests/parity/gaps.tsv, they explain nothing now',
    TINT.changed,
    stale.map((gap) => [gap.term, gap.fact]),
  )

  return ok
}

async function main(): Promise<void> {
  const work = workDir()

  try {
    const bin = shims(work)
    const started = performance.now()

    const results = new Map<Term, Facts>(terms.map((term) => [term, {}]))
    const queues = Map.groupBy(mine.walks, (one) => one.term)
    const homes = new Map<string, Promise<Fixture>[]>()
    const kindOf = (term: Term, journey: Journey) => `${term}${journey.unwired ? ' bare' : ''}`

    const homeOf = (term: Term, journey: Journey): Promise<Fixture> => {
      const made = homes.get(kindOf(term, journey)) ?? []
      const slot = `${journey.unwired ? 'bare' : ''}${String(made.length).padStart(4, '0')}`

      const home =
        made[0]?.then((first) => twin(first, work, bin, REPO, slot)) ??
        build(term, work, bin, REPO, slot, !journey.unwired, shell)

      homes.set(kindOf(term, journey), [...made, home])

      return home
    }

    const journeyOf = (one: Walk) => journeys.find((journey) => journey.id === one.journey) as Journey
    const left = (queue: readonly Walk[]) => queue.reduce((sum, one) => sum + one.ms, 0)

    const next = (term: Term): Walk | undefined =>
      queues.get(term)?.shift() ?? [...queues.values()].sort((a, b) => left(b) - left(a))[0]?.shift()

    spent.marks.push(['homes and walks', performance.now()])
    begin('Building homes and walking journeys', mine.walks.length)
    cpu.from = cpuNow()
    const lanes = [...mine.lanes].flatMap(([term, count]) => Array.from({ length: count }, () => term))

    await Promise.all(
      lanes.map(async (start) => {
        const own = new Map<string, Fixture>()

        for (let one = next(start); one; one = next(one.term)) {
          const journey = journeyOf(one)
          const kind = kindOf(one.term, journey)
          const home = own.get(kind) ?? (await homeOf(one.term, journey))
          own.set(kind, home)
          Object.assign(results.get(one.term) ?? {}, await walk(home, journey, true))
          step(nameOf(one))
        }
      }),
    )
    cpu.to = cpuNow()

    writeFileSync(
      values.times,
      [...new Map([...readTimes(values.times), ...walked])]
        .map(([name, ms]) => `${name.replace(' ', '\t')}\t${Math.round(ms)}\n`)
        .join(''),
    )

    const moved = terms.flatMap((term) =>
      journeys.flatMap((journey) => {
        if (!picked(term, journey.id)) {
          return []
        }

        const facts = results.get(term) ?? {}
        const first = strays(term, facts, `${journey.id}.`).map((id) => `${id}=${facts[id] ?? '-'}`)

        return first.length > 0 ? [{ term, journey, first }] : []
      }),
    )

    if (moved.length > Math.max(3, Math.ceil(terms.length * journeys.length * 0.15))) {
      line.say(
        `${moved.length} journeys moved or missed the spec — too many to be a loaded machine, so none is walked again`,
      )
    } else if (moved.length > 0) {
      spent.marks.push(['again', performance.now()])
      begin(`Walking again, ${AGAIN} at a time`, moved.length)
      const byTerm = [...Map.groupBy(moved, ({ term }) => term).values()]

      await pool(byTerm, AGAIN, async (group) => {
        for (const { term, journey } of group) {
          const home = await (homes.get(kindOf(term, journey))?.[0] as Promise<Fixture>)
          const facts = results.get(term) ?? {}

          for (let attempt = 0; attempt < 2; attempt++) {
            const retry = await walk(home, journey, false)

            for (const id of Object.keys(facts)) {
              if (id.startsWith(`${journey.id}.`)) {
                delete facts[id]
              }
            }

            Object.assign(facts, retry)

            if (strays(term, retry, `${journey.id}.`).length === 0) {
              break
            }
          }

          step(`${term} ${journey.id}`)
        }
      })

      for (const { term, journey, first } of moved) {
        warn('parity walked a journey again', `${term} ${journey.id}: ${first.join(' ')}`)
      }

      const one = moved.length === 1
      line.say(
        `walked ${moved.length} ${one ? 'journey' : 'journeys'} again, ${AGAIN} at a time and each terminal's in turn, since ${one ? 'its' : 'their'} facts moved or missed the spec on the first walk:\n${moved.map(({ term, journey, first }) => `  ${term} ${journey.id}: ${first.join(' ')}`).join('\n')}`,
      )

      if (process.env.TTHEME_PARITY_AGAIN) {
        appendFileSync(
          process.env.TTHEME_PARITY_AGAIN,
          moved
            .map(({ term, journey, first }) => `${process.pid}\t${term}\t${journey.id}\t${first.join(' ')}\n`)
            .join(''),
        )
      }
    }

    line.done()
    clearInterval(beat)

    const fresh = tableOf(results, wanted, old, picked)
    const scoped: Table = new Map(old.entries().filter(([id]) => journeys.some((j) => id.split('.')[0] === j.id)))

    if (values.update) {
      const broke = new Set([...fresh.keys()].flatMap((id) => (id.endsWith('.error') ? [id.split('.')[0]] : [])))
      const kept: Table = new Map(fresh.entries().filter(([id]) => !broke.has(id.split('.')[0])))
      writeTable(
        merged(
          old,
          kept,
          journeys.flatMap((j) => (broke.has(j.id) ? [] : [j.id])),
        ),
      )
      timing(lanes.length)
      console.log(`wrote tests/parity/facts.tsv (${seconds(started)})`)
      report(fresh, fresh)

      if (broke.size > 0) {
        console.error(`\n${[...broke].join(', ')} broke off before its end, so none of its facts were recorded`)
        process.exitCode = 1
      }

      noneStopped()

      return
    }

    const met = report(fresh, scoped)
    timing(lanes.length)
    const ok = noneStopped() && met && whole()
    console.log(
      `\n${ok ? tint(TINT.same, MARK.same) : tint(TINT.broken, MARK.broken)} parity ${ok ? 'ok' : 'failed'} — ${journeys.length} journeys × ${terms.length} terminals in ${seconds(started)}`,
    )

    if (!ok) {
      process.exitCode = 1
    }
  } finally {
    await reap(work)

    if (!values.keep) {
      rmSync(work, { recursive: true, force: true })
    } else {
      console.log(`kept ${work}`)
    }
  }
}

await main()

if (import.meta.main) {
  process.exit()
}
