import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const NAMED = /(\.|_)(test|spec)\.(c|m)?(j|t)sx?$/

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { times: { type: 'string' }, record: { type: 'string' } },
})

const [which = '', ...rest] = positionals
const [k = 0, of = 0] = /^\d{1,2}\/\d{1,2}$/.test(which) ? which.split('/').map(Number) : []

if (k < 1 || k > of) {
  console.error(
    'usage: bun tests/split.ts k/N [--times <tsv>] [--record <tsv>] [-- <bun test options>] — runs the kth of N shares of the unit test files, split on the times in --times, and fails unless it ran exactly its share and the N shares hold every test file once',
  )
  process.exit(2)
}

const listed = spawnSync('git', ['ls-files', '-z'], { encoding: 'utf8' })

if (listed.status !== 0) {
  console.error(`split: git ls-files failed: ${listed.stderr.trim()}`)
  process.exit(2)
}

const files = listed.stdout.split('\0').filter((file) => NAMED.test(file.split('/').at(-1) ?? ''))

const times = new Map(
  (values.times && existsSync(values.times) ? readFileSync(values.times, 'utf8') : '').split('\n').flatMap((line) => {
    const [file, ms] = line.split('\t')

    return file && ms && /^\d{1,7}$/.test(ms) ? [[file, Number(ms)] as const] : []
  }),
)

const known = files.flatMap((file) => times.get(file) ?? []).toSorted((a, b) => a - b)
const median = known[Math.floor((known.length - 1) / 2)] ?? 1
const weight = (file: string) => times.get(file) ?? median

const shares = Array.from({ length: of }, () => ({ files: [] as string[], ms: 0 }))

for (const file of files.toSorted((a, b) => weight(b) - weight(a) || (a < b ? -1 : 1))) {
  const least = shares.reduce((low, share) => (share.ms < low.ms ? share : low))
  least.files.push(file)
  least.ms += weight(file)
}

const count = new Map<string, number>()

for (const file of shares.flatMap((share) => share.files)) {
  count.set(file, (count.get(file) ?? 0) + 1)
}

const wrong = files.filter((file) => count.get(file) !== 1)

if (wrong.length > 0 || count.size !== files.length) {
  console.error(`split: the ${of} shares hold these files other than once: ${wrong.join(', ')}`)
  process.exit(1)
}

const mine = shares[k - 1]?.files ?? []

const plan = createHash('sha256')
  .update(shares.map((share) => share.files.toSorted().join(',')).join('|'))
  .digest('hex')
  .slice(0, 12)

const dir = mkdtempSync(join(tmpdir(), 'ttheme-split-'))
const list = join(dir, 'files.txt')
const timings = join(dir, 'timings.json')
const junit = join(dir, 'junit.xml')

writeFileSync(list, `${mine.join('\n')}\n`)

writeFileSync(
  timings,
  JSON.stringify({ version: 1, files: Object.fromEntries(mine.map((file) => [file, weight(file)])) }),
)

const ran = spawnSync(
  'mise',
  [
    'run',
    'test',
    '--',
    `--files-from=${list}`,
    `--timings=${timings}`,
    '--reporter=junit',
    `--reporter-outfile=${junit}`,
    ...rest,
  ],
  { stdio: 'inherit' },
)

const report = existsSync(junit) ? readFileSync(junit, 'utf8') : ''
const took = new Map<string, number>()

for (const [, file = '', time = '0'] of report.matchAll(/<testsuite [^>]*?file="([^"]+)"[^>]*? time="([\d.]+)"/g)) {
  took.set(file, Math.max(took.get(file) ?? 0, Math.round(Number(time) * 1000)))
}

const missed = mine.filter((file) => !took.has(file))
const strays = [...took.keys()].filter((file) => !mine.includes(file))

if (values.record) {
  writeFileSync(values.record, [...took].map(([file, ms]) => `${file}\t${ms}\n`).join(''))
}

if (missed.length > 0 || strays.length > 0) {
  console.error(
    `split: shard ${k}/${of} did not run exactly its share:${missed.map((file) => `\n  never ran ${file}`).join('')}${strays.map((file) => `\n  ran ${file}, another shard's`).join('')}`,
  )
  process.exit(1)
}

console.log(
  `split: shard ${k}/${of} ran all ${mine.length} of its test files; the ${of} shares hold the ${files.length} test files with no gap and no overlap (split ${plan}, ${times.size > 0 ? `balanced on the times in ${values.times}` : 'every file weighed the same, with no times to balance on'})`,
)

process.exit(ran.status ?? 1)
