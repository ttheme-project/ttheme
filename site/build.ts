import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, join, parse } from 'node:path'
import tailwind from '@tailwindcss/postcss'
import postcss from 'postcss'
import subsetFont from 'subset-font'
import { EXIT_CODES } from '../src/cli/answer.ts'
import { type Contributor, contributorsIn } from '../src/cli/github.ts'
import { repoFacts, showcase } from '../src/cli/showcase.ts'
import { DOCS_URL, docsOf, flagRows, headOf, SECTIONS, usageOf, VERB_SPECS } from '../src/cli/verbs.ts'
import { messageOf } from '../src/core/caught.ts'
import { listAt, recordAt, textAt } from '../src/core/record.ts'
import { reach } from '../src/store/available.ts'
import {
  BangumiPictures,
  castWorks,
  fetchArt,
  fetchCasts,
  fetchLineages,
  fetchPeople,
  fetchPlaces,
  keepIndexIn,
  type Recorded,
  recordedWorks,
  withPalettes,
} from './lib/art-source'
import { entries, themes } from './lib/builtin'
import type { Commands } from './lib/commands'
import type { Repo } from './lib/facts'
import { REPO } from './lib/gallery'
import { markMasks, springOf } from './lib/mark-masks'
import { AGENT_SEARCH_PATH, pageLinks } from './lib/seo'
import { checkTour } from './lib/tour-frames'
import { releasedSkill } from './skill-source'
import vercel from './vercel.json' with { type: 'json' }

export const SITE = import.meta.dirname
export const ASSETS = join(SITE, 'public', 'assets')

const OUTPUT = join(SITE, '.vercel', 'output')

export const IMMUTABLE = 'public, max-age=31536000, s-maxage=31536000, immutable'

export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'x-frame-options': 'DENY',
}

const HTML = 'text/html; charset=utf-8'

const MARKDOWN = 'text/markdown; charset=utf-8'

const SNAPSHOT = join(SITE, 'marketplaces.json')

const REPO_FILE = join(SITE, 'repo.json')

const CONTRIBUTORS_FILE = join(SITE, 'contributors.json')

const UNLISTED = new Set(['kecan0406', 'claude', 'ampagent'])

const ART_FILE = join(SITE, 'art.json')

const COMMONS_FILE = join(SITE, 'commons.json')

const AUTHORITY_URL = 'https://names.ttheme.dev/authority.json'

const AUTHORITY_COPY = join(SITE, '..', 'node_modules', '@kecan0406', 'aninames', 'lib', 'authority.json')

const CAST_FILE = join(SITE, 'cast.json')

const PEOPLE_FILE = join(SITE, 'people.json')

const PLACES_FILE = join(SITE, 'places.json')

const LINEAGES_FILE = join(SITE, 'lineages.json')

const SKILL_FILE = join(SITE, 'skill.json')

const COMMANDS = join(SITE, 'commands.json')

const KEPT_INDEX = join(SITE, '..', 'node_modules', '.cache', 'aninames')

const KEPT_PICTURES = join(SITE, '..', 'node_modules', '.cache', 'bangumi-pictures.json')

const KEPT_MS = 24 * 60 * 60 * 1000

const ALREADY_STALE = new Date(0)

const KEPT_FONTS = join(SITE, '..', 'node_modules', '.cache', 'site-fonts')

const CUTTER_VERSIONS = readFileSync(join(SITE, '..', 'bun.lock'))

const SHAPING =
  'rvrn ccmp liga locl mark mkmk rlig frac numr dnom calt clig curs kern rclt valt vert vkrn vpal vrt2 ltra ltrm rtla rtlm rand jalt chws vchw halt vhal palt Harf HARF Buzz BUZZ init medi fina isol med2 fin2 fin3 cswh mset stch ljmo vjmo tjmo abvs blws abvm blwm nukt akhn rphf rkrf pref blwf half abvf pstf cfar vatu cjct pres psts haln dist'.split(
    ' ',
  )

const FEATURES = [...SHAPING, 'cv02', 'cv03', 'cv04', 'cv11', 'ss01', 'tnum']

const FACES = [
  { css: '@fontsource-variable/inter/index.css', weights: [400, 700] },
  { css: '@fontsource/nunito/800.css' },
  { css: '@fontsource/nunito/900.css' },
] as const

const SYMBOLS = '-extra-'

const CJK = '@fontsource/biz-udgothic/700.css'

const DRAWN = ['app', 'components', 'client', 'lib', '../docs']

const LATIN_END = 0x24f

const MONO = [
  ['JetBrainsMono-Regular', 400],
  ['JetBrainsMono-Bold', 700],
] as const

const BLOCKS = [
  [
    'core',
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+2600-27BF,U+FEFF,U+FFFD',
  ],
  ['arrows', 'U+2190-21FF'],
  ['math', 'U+2200-22FF'],
  ['technical', 'U+2300-23FF'],
  ['shapes', 'U+2500-25FF'],
] as const

const MONO_SUBSETS = [...BLOCKS, ['rest', outside(BLOCKS.map(([, ranges]) => ranges).join(','))]] as const

const PRELOAD = ['inter-latin-wght-normal', 'nunito-latin-900-normal', 'JetBrainsMono-Regular-core']

const subsets = new Map<string, Promise<Uint8Array>>()

type Range = [from: number, to: number]

class Shelf {
  readonly #production: boolean
  readonly #names = new Map<string, string>()

  constructor(production: boolean) {
    this.#production = production
  }

  put(file: string, data: Uint8Array | string): string {
    const { name, ext } = parse(file)
    const shipped = this.#production || ext === '.woff2' ? `${name}-${Bun.hash(data).toString(36)}${ext}` : file
    writeFileSync(join(ASSETS, shipped), data)
    this.#names.set(name, shipped)

    return shipped
  }

  url(name: string): string {
    const shipped = this.#names.get(name)

    if (!shipped) throw new Error(`${name} was never shipped`)

    return `/assets/${shipped}`
  }
}

function spans(ranges: string): Range[] {
  return ranges.split(',').map((range) => {
    const [from = '', to = from] = range.trim().slice(2).split('-')

    return [Number.parseInt(from, 16), Number.parseInt(to, 16)]
  })
}

function hex(point: number): string {
  return point.toString(16).toUpperCase().padStart(4, '0')
}

function span([from, to]: Range): string {
  return from === to ? `U+${hex(from)}` : `U+${hex(from)}-${hex(to)}`
}

function outside(ranges: string): string {
  const gaps: Range[] = []
  let next = 0

  for (const [from, to] of spans(ranges).sort(([a], [b]) => a - b)) {
    if (from > next) gaps.push([next, from - 1])
    next = Math.max(next, to + 1)
  }

  if (next <= 0x10ffff) gaps.push([next, 0x10ffff])

  return gaps.map(span).join(',')
}

function characters(ranges: string): string {
  let text = ''

  for (const [from, to] of spans(ranges))
    for (let point = from; point <= to; point++) text += String.fromCodePoint(point)

  return text
}

function rangesOf(text: string): string {
  const runs: Range[] = []

  for (const point of [...new Set(Array.from(text, (char) => char.codePointAt(0) as number))].sort((a, b) => a - b)) {
    const last = runs.at(-1)

    if (last?.[1] === point - 1) last[1] = point
    else runs.push([point, point])
  }

  return runs.map(span).join(',')
}

function subset(font: Uint8Array, text: string, weights?: readonly [number, number]): Promise<Uint8Array> {
  const options = {
    targetFormat: 'woff2' as const,
    keepFeatures: FEATURES,
    ...(weights ? { variationAxes: { wght: { min: weights[0], max: weights[1] } } } : {}),
  }

  const name = `${createHash('sha256')
    .update(CUTTER_VERSIONS)
    .update(JSON.stringify([options, text]))
    .update(font)
    .digest('hex')}.woff2`

  const held = subsets.get(name)

  if (held) return held

  const part = keptFont(name, () => subsetFont(Buffer.from(font), text, options))
  subsets.set(name, part)

  return part
}

async function keptFont(name: string, cut: () => Promise<Uint8Array>): Promise<Uint8Array> {
  const path = join(KEPT_FONTS, name)
  const held = await readFile(path).catch(() => null)

  if (held) return held

  const font = await cut()
  const unfinished = `${path}.${process.pid}`
  mkdirSync(KEPT_FONTS, { recursive: true })
  writeFileSync(unfinished, font)
  renameSync(unfinished, path)

  return font
}

function dropUnusedFonts(): void {
  for (const name of readdirSync(KEPT_FONTS)) {
    if (name.endsWith('.woff2') && !subsets.has(name)) rmSync(join(KEPT_FONTS, name), { force: true })
  }
}

async function mono(shelf: Shelf): Promise<string> {
  const faces: string[] = []

  for (const [file, weight] of MONO) {
    const font = readFileSync(join(SITE, 'app', 'fonts', `${file}.woff2`))

    for (const [name, ranges] of MONO_SUBSETS) {
      const src = shelf.put(`${file}-${name}.woff2`, await subset(font, characters(ranges)))
      faces.push(
        `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};font-display:swap;src:url(${src}) format('woff2');unicode-range:${ranges}}`,
      )
    }
  }

  return faces.join('\n')
}

function facesIn(css: string): { face: string; file: string; ranges: string }[] {
  return (readFileSync(css, 'utf8').match(/@font-face\s*\{[^}]*\}/g) ?? []).map((face) => {
    const file = face.match(/url\(\.\/files\/([^)]+\.woff2)\)/)?.[1]
    const ranges = face.match(/unicode-range:\s*([^;]+);/)?.[1]

    if (!file || !ranges) throw new Error(`${css} has a face without a woff2 file and a unicode-range`)

    return { face, file, ranges }
  })
}

function moved(face: string, src: string, ranges: string): string {
  return face
    .replace(/url\(\.\/files\/[^)]+\.woff2\)/, `url(${src})`)
    .replace(/unicode-range:\s*[^;]+;/, `unicode-range: ${ranges};`)
}

async function fontsource(shelf: Shelf): Promise<string> {
  const faces: string[] = []

  for (const spec of FACES) {
    const css = Bun.resolveSync(spec.css, SITE)
    const weights = 'weights' in spec ? spec.weights : undefined

    for (const { face, file, ranges } of facesIn(css)) {
      if (file.includes(SYMBOLS)) continue
      const font = readFileSync(join(dirname(css), 'files', file))
      const src = shelf.put(file, await subset(font, characters(ranges), weights))
      const weighed = weights ? face.replace(/font-weight:\s*[^;]+;/, `font-weight: ${weights.join(' ')};`) : face
      faces.push(moved(weighed, src, ranges))
    }
  }

  return faces.join('\n')
}

async function drawn(): Promise<string> {
  const { marketplaces } = await import('./lib/marketplaces')
  const palettes = [...themes, ...marketplaces.flatMap((marketplace) => marketplace.palettes)]

  const sources = DRAWN.flatMap((dir) =>
    readdirSync(join(SITE, dir), { recursive: true, encoding: 'utf8' }).flatMap((file) =>
      /\.(tsx?|css|md)$/.test(file) && !file.endsWith('.test.ts') ? [readFileSync(join(SITE, dir, file), 'utf8')] : [],
    ),
  )

  const text = [
    ...palettes.flatMap((theme) => [
      theme.name,
      ...[theme.work, ...theme.also].flatMap((work) => (work ? [work.name, work.native ?? ''] : [])),
    ]),
    ...marketplaces.flatMap((marketplace) => [marketplace.id, marketplace.about]),
    ...sources,
  ].join('')

  return [...new Set(text)].filter((char) => (char.codePointAt(0) as number) > LATIN_END).join('')
}

async function cjk(shelf: Shelf, text: string): Promise<string> {
  const css = Bun.resolveSync(CJK, SITE)
  const faces: string[] = []

  for (const { face, file, ranges } of facesIn(css)) {
    const covered = spans(ranges)

    const inside = (char: string) => {
      const point = char.codePointAt(0) as number

      return covered.some(([from, to]) => point >= from && point <= to)
    }

    const here = Array.from(text).filter(inside).join('')

    if (!here) continue
    const font = readFileSync(join(dirname(css), 'files', file))
    const src = shelf.put(file, await subset(font, here))
    faces.push(moved(face, src, rangesOf(here)))
  }

  return faces.join('\n')
}

async function styles(production: boolean, faces: string): Promise<string> {
  const from = join(SITE, 'app', 'globals.css')

  const css = readFileSync(from, 'utf8')

  const result = await postcss([tailwind({ base: SITE, optimize: production })]).process(
    `${css}\n${faces}\n${markMasks(springOf(css))}`,
    { from },
  )

  return result.css
}

async function bundle(file: string, production: boolean): Promise<string> {
  const result = await Bun.build({
    entrypoints: [join(SITE, 'client', file)],
    outdir: ASSETS,
    naming: production ? '[name]-[hash].[ext]' : '[name].[ext]',
    target: 'browser',
    minify: production,
    sourcemap: production ? 'none' : 'linked',
  })

  const output = result.outputs.find((one) => one.kind === 'entry-point')

  if (!result.success || !output) throw new AggregateError(result.logs, `the client bundle ${file} did not build`)

  return `/assets/${basename(output.path)}`
}

async function client(production: boolean): Promise<{ js: string; builder: string }> {
  const [js, builder] = await Promise.all([bundle('main.ts', production), bundle('palette-builder.tsx', production)])

  return { js, builder }
}

export async function buildAssets(production: boolean): Promise<void> {
  rmSync(ASSETS, { recursive: true, force: true })
  mkdirSync(ASSETS, { recursive: true })
  const shelf = new Shelf(production)
  const faces = [await mono(shelf), await fontsource(shelf), await cjk(shelf, await drawn())]
  dropUnusedFonts()
  shelf.put('site.css', await styles(production, faces.join('\n')))

  const manifest = {
    css: shelf.url('site'),
    ...(await client(production)),
    fonts: PRELOAD.map((name) => shelf.url(name)),
    terminals: picturesIn(shelf, 'terminals'),
    stickers: picturesIn(shelf, 'stickers'),
    reload: production ? '' : '/__reload',
  }

  kept(join(SITE, 'assets.json'), `${JSON.stringify(manifest, null, 2)}\n`)
}

function picturesIn(shelf: Shelf, name: string): Record<string, string> {
  const folder = join(SITE, 'app', name)

  return Object.fromEntries(
    readdirSync(folder)
      .sort()
      .map((file) => [parse(file).name, `/assets/${shelf.put(file, readFileSync(join(folder, file)))}`]),
  )
}

function kept(path: string, text: string): void {
  if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text)
}

export function commands(): void {
  const shown = VERB_SPECS.filter((verb) => !verb.hidden)

  const data: Commands = {
    sections: SECTIONS.flatMap(({ section, title }) => {
      const verbs = shown.filter((verb) => verb.section === section)

      return verbs.length === 0
        ? []
        : [
            {
              title,
              commands: verbs.map((verb) => ({
                name: verb.name,
                usage: `ttheme ${usageOf(verb)}`,
                head: headOf(verb.about),
                about: verb.about,
                actions: verb.actions ?? [],
                flags: flagRows(verb),
                notes: verb.notes ?? [],
                exits: verb.flags?.json !== undefined,
              })),
            },
          ]
    }),
    exits: EXIT_CODES,
  }

  kept(COMMANDS, `${JSON.stringify(data, null, 2)}\n`)
}

async function fetched<T>(path: string, what: string, load: () => Promise<T>, empty: T, fresh: boolean) {
  const held = statSync(path, { throwIfNoEntry: false })

  if (!fresh && held && Date.now() - held.mtimeMs < KEPT_MS) return

  try {
    writeFileSync(path, `${JSON.stringify(await load())}\n`)
  } catch (error) {
    if (fresh) throw new Error(`the ${what} did not load — ${(error as Error).message}`, { cause: error })
    process.stderr.write(`site: no ${held ? 'newer ' : ''}${what} — ${(error as Error).message}\n`)

    if (held) return
    writeFileSync(path, `${JSON.stringify(empty)}\n`)
    utimesSync(path, ALREADY_STALE, ALREADY_STALE)
  }
}

type Credited = Pick<Contributor, 'login' | 'id'>

function githubHeaders(token: string | undefined) {
  return { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) }
}

async function contributorsOf(repo: string, token: string | undefined): Promise<Credited[]> {
  const listed: Credited[] = []
  const headers = githubHeaders(token)

  for (let page = 1; page <= 10; page++) {
    const url = `https://api.github.com/repos/${repo}/contributors?per_page=100&page=${page}`
    const response = await reach(url, undefined, undefined, headers)

    if (response.status === 204) break
    const batch = contributorsIn(await response.json())

    listed.push(
      ...batch.flatMap(({ login, id, type }) =>
        type === 'User' && !UNLISTED.has(login.toLowerCase()) ? [{ login, id }] : [],
      ),
    )

    if (batch.length < 100) break
  }

  return listed
}

async function contributorsOrNone(token: string | undefined, say: (message: string) => void): Promise<Credited[]> {
  try {
    return await contributorsOf(REPO, token)
  } catch (error) {
    say(`no contributors to ${REPO}, so Special thanks lists none — ${messageOf(error)}`)

    return []
  }
}

function docsWritten(): string[] {
  return readdirSync(join(SITE, '..', 'docs'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.md'))
    .map((file) => `docs/${file}`)
}

function git(...args: string[]): string {
  try {
    const { stdout, success } = Bun.spawnSync(['git', ...args], {
      cwd: join(SITE, '..'),
      env: { ...process.env, TZ: 'UTC' },
      stderr: 'ignore',
    })

    return success ? stdout.toString().trim() : ''
  } catch {
    return ''
  }
}

function committedOn(file: string): string {
  return git('log', '-1', '--format=%cd', '--date=format-local:%Y-%m-%dT%H:%M:%SZ', '--', file)
}

async function changedOn(file: string, token: string | undefined): Promise<string> {
  const query = new URLSearchParams({ path: file, per_page: '1' })
  const url = `https://api.github.com/repos/${REPO}/commits?${query}`
  const answer: unknown = await (await reach(url, undefined, undefined, githubHeaders(token))).json()
  const [last] = listAt(answer, 'commits')
  const date = textAt(recordAt(recordAt(last, 'commit'), 'committer'), 'date')

  if (!date) throw new Error(`GitHub names no commit of ${file}`)

  return date
}

async function changedOf(token: string | undefined, say: (message: string) => void): Promise<Record<string, string>> {
  const whole = git('rev-parse', '--is-shallow-repository') === 'false'

  const dated = await Promise.all(
    docsWritten().map(async (file) => {
      try {
        return [[file, (whole && committedOn(file)) || (await changedOn(file, token))] as const]
      } catch (error) {
        say(`no date of ${file}, so its page carries none — ${messageOf(error)}`)

        return []
      }
    }),
  )

  return Object.fromEntries(dated.flat())
}

async function repoOf(token: string | undefined, say: (message: string) => void): Promise<Repo> {
  const [facts, changed] = await Promise.all([repoFacts(REPO, token), changedOf(token, say)])

  return { ...facts, changed }
}

async function authority(): Promise<{ works: unknown[] }> {
  try {
    const response = await fetch(AUTHORITY_URL, { signal: AbortSignal.timeout(15000) })

    if (response.ok) return (await response.json()) as { works: unknown[] }
    process.stderr.write(`site: ${AUTHORITY_URL} answered ${response.status}, so the works are the package's\n`)
  } catch (error) {
    process.stderr.write(`site: ${AUTHORITY_URL} — ${(error as Error).message}, so the works are the package's\n`)
  }

  return JSON.parse(readFileSync(AUTHORITY_COPY, 'utf8')) as { works: unknown[] }
}

async function worksWithPalettes(): Promise<{ works: unknown[] }> {
  const { works } = await authority()
  const shown = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as { palettes: { subject?: string }[] }[]
  const palettes = [...entries, ...shown.flatMap((one) => one.palettes)]

  return { works: withPalettes(works, new Set(palettes.flatMap(({ subject }) => subject ?? []))) }
}

async function keptArt<T>(load: (pictures: BangumiPictures) => Promise<T>): Promise<T> {
  const pictures = new BangumiPictures(
    existsSync(KEPT_PICTURES) ? JSON.parse(readFileSync(KEPT_PICTURES, 'utf8')) : undefined,
  )

  try {
    return await load(pictures)
  } finally {
    mkdirSync(dirname(KEPT_PICTURES), { recursive: true })
    writeFileSync(KEPT_PICTURES, JSON.stringify(pictures.kept()))
  }
}

function worksOf(): Recorded[] {
  const recorded = recordedWorks(JSON.parse(readFileSync(COMMONS_FILE, 'utf8')))
  const known = new Set(recorded.map((work) => work.id))
  const shown = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as { works: Recorded[] }[]
  const proposed = shown.flatMap((one) => one.works).filter((work) => !known.has(work.id))

  return [...recorded, ...proposed.map((work) => ({ ...work, characters: work.characters ?? [] }))]
}

export async function snapshot(fresh: boolean): Promise<void> {
  const token = process.env.GITHUB_TOKEN
  const say = (message: string) => process.stderr.write(`site: ${message}\n`)

  await fetched(SNAPSHOT, 'marketplaces', () => showcase(token), [], fresh)
  await fetched(COMMONS_FILE, 'works', worksWithPalettes, { works: [] }, fresh)
  await fetched(REPO_FILE, `stars of ${REPO}`, () => repoOf(token, say), null, fresh)
  await fetched(
    CONTRIBUTORS_FILE,
    `contributors to ${REPO}`,
    () => (fresh ? contributorsOrNone(token, say) : contributorsOf(REPO, token)),
    [],
    fresh,
  )
  await fetched(SKILL_FILE, 'skill of the latest release', releasedSkill, null, fresh)
  const works = worksOf()

  const keys = {
    ...(process.env.TMDB_TOKEN ? { tmdb: process.env.TMDB_TOKEN } : {}),
    ...(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET
      ? { twitch: { id: process.env.TWITCH_CLIENT_ID, secret: process.env.TWITCH_CLIENT_SECRET } }
      : {}),
    ...(process.env.BANGUMI_TOKEN ? { bangumi: process.env.BANGUMI_TOKEN } : {}),
  }

  keepIndexIn(KEPT_INDEX)
  await Promise.all([
    fetched(ART_FILE, 'key art', () => keptArt((pictures) => fetchArt(works, keys, say, pictures)), {}, fresh),
    fetched(CAST_FILE, 'casts', () => fetchCasts(castWorks(works), say), {}, fresh),
    fetched(PEOPLE_FILE, 'people', () => fetchPeople(works), {}, fresh),
    fetched(PLACES_FILE, 'places', () => fetchPlaces(works), {}, fresh),
    fetched(LINEAGES_FILE, 'lineages', () => fetchLineages(works), {}, fresh),
  ])
}

async function prerender(bundle: string): Promise<Record<string, { path: string; contentType: string }>> {
  const { default: server, DATA, PRERENDERED } = (await import(bundle)) as typeof import('./server')
  const overrides: Record<string, { path: string; contentType: string }> = {}

  const fetched = async (path: string, accept = '*/*'): Promise<Response> => {
    const response = await server.handle(new Request(`http://site${path}`, { headers: { accept } }))

    if (response.status !== 200) throw new Error(`${path} answered ${response.status}`)

    return response
  }

  const copied = async (path: string) => {
    const type = (await fetched(path, MARKDOWN)).headers.get('content-type')

    if (type !== MARKDOWN) throw new Error(`${path} has no Markdown copy: it answered ${type}`)
  }

  const write = (name: string, body: string | Uint8Array) => {
    const file = join(OUTPUT, 'static', name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }

  for (const path of PRERENDERED) {
    const name = path === '/' ? 'index' : decodeURIComponent(path.slice(1))
    write(`${name}.html`, await (await fetched(path)).text())
    await copied(path)

    if (path !== '/') overrides[`${name}.html`] = { path: name, contentType: HTML }
  }

  for (const path of DATA) write(decodeURIComponent(path.slice(1)), await (await fetched(path)).bytes())

  await copied(`${AGENT_SEARCH_PATH}?q=palette`)

  return overrides
}

async function output(): Promise<void> {
  rmSync(OUTPUT, { recursive: true, force: true })
  cpSync(ASSETS, join(OUTPUT, 'static', 'assets'), { recursive: true })
  const lambda = join(OUTPUT, 'functions', 'render.func')
  const result = await Bun.build({ entrypoints: [join(SITE, 'server.ts')], outdir: lambda, target: 'bun' })

  if (!result.success) throw new AggregateError(result.logs, 'the server bundle did not build')
  const { version } = JSON.parse(readFileSync(Bun.resolveSync('elysia/package.json', SITE), 'utf8'))
  writeFileSync(join(lambda, 'package.json'), '{"type":"module"}\n')
  writeFileSync(
    join(lambda, '.vc-config.json'),
    JSON.stringify({
      runtime: `bun${vercel.bunVersion}`,
      handler: 'server.js',
      launcherType: 'Nodejs',
      shouldAddHelpers: true,
      framework: { slug: 'elysia', version },
    }),
  )
  const overrides = await prerender(join(lambda, 'server.js'))
  writeFileSync(
    join(OUTPUT, 'config.json'),
    JSON.stringify({
      version: 3,
      routes: [
        { src: '/(.*)', headers: SECURITY_HEADERS, continue: true },
        { src: '/assets/(.*)', headers: { 'cache-control': IMMUTABLE }, continue: true },
        {
          src: '^/(?!assets/).*$',
          has: [{ type: 'header', key: 'accept', value: '(?i).*text/markdown.*' }],
          dest: '/render',
        },
        { handle: 'filesystem' },
        { src: '/(.*)', dest: '/render' },
        { handle: 'hit' },
        { src: '^/(?:index)?$', headers: { link: pageLinks('/') }, continue: true },
        {
          src: '^/((?!assets/|\\.well-known/|index$|render$)(?!.*\\.json$).+)$',
          headers: { link: pageLinks('/$1') },
          continue: true,
        },
        {
          src: '^/(?!assets/|\\.well-known/|render$)(?!.*\\.json$).*$',
          missing: [{ type: 'header', key: 'sec-purpose' }],
          headers: { vary: 'Accept' },
          continue: true,
        },
      ],
      overrides,
    }),
  )
}

async function docsChecked(): Promise<void> {
  const { DOC_FILES, DOC_PAGES, DOCS_PATH } = await import('./lib/docs')

  const loose = docsWritten().filter((file) => !DOC_FILES.includes(file))

  const unlinked = VERB_SPECS.filter((verb) => !verb.hidden).flatMap((verb) => {
    const url = new URL(docsOf(verb))
    const page = DOC_PAGES.find((doc) => doc.path === url.pathname)

    return page?.ids.includes(url.hash.slice(1)) ? [] : [url.href]
  })

  if (new URL(DOCS_URL).pathname !== DOCS_PATH) throw new Error(`the CLI's DOCS_URL is not ${DOCS_PATH}`)

  if (loose.length > 0) throw new Error(`no page of site/lib/docs.ts lists ${loose.join(', ')}`)

  if (unlinked.length > 0) throw new Error(`ttheme help links to ${unlinked.join(', ')}, which the docs do not hold`)
}

if (import.meta.main) {
  if (process.argv[2] === 'snapshot') {
    await snapshot(false)
    process.exit(0)
  }

  if (process.argv[2] === 'output') {
    await docsChecked()
    await buildAssets(true)
    await output()
    process.exit(0)
  }

  checkTour()
  await snapshot(true)
  commands()

  const { exitCode } = Bun.spawnSync([process.execPath, import.meta.path, 'output'], {
    stdio: ['inherit', 'inherit', 'inherit'],
  })

  process.exit(exitCode)
}
