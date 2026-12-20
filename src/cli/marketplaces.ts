import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { parse } from 'smol-toml'
import { messageOf } from '../core/caught.ts'
import { aboutOf, type Commons, mergeWorks, type Work, workKeys, workOf, WORKS_DIR } from '../core/commons.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { need } from '../core/need.ts'
import { gateLines } from '../core/own.ts'
import { isRecord } from '../core/record.ts'
import { marketplaceNameProblem, marketplaceToml, readmeOf } from '../core/scaffold.ts'
import { SETS_DIR, unknownKeys } from '../core/sets.ts'
import { ago, escaped, inertLines, quoted } from '../core/text.ts'
import { type Identity, MARKETPLACE_FILE, marketplaceId, publisherOf, slugOf, tailOf, workIdOf } from '../core/theme.ts'
import { tooManyArguments } from '../messages/cli.ts'
import * as msg from '../messages/marketplaces.ts'
import { nameOf, readCommons, readMarketplaces, refreshCommons } from '../store/available.ts'
import { writeAtomic } from '../store/edits.ts'
import { type Installed, readInstalled, writeInstalled } from '../store/installed.ts'
import {
  type LocalMarketplace,
  localMarketplaces,
  ownIn,
  readMarketplaceDir,
  setFiles,
  setsDir,
  workFiles,
} from '../store/local.ts'
import { type CacheHome, cacheHome, type Homes, homesOf } from '../store/paths.ts'
import { fetchCorpus, hasCorpus } from '../store/schemes.ts'
import {
  autoUpdates,
  cachePath,
  defaultLocal,
  freshness,
  installedPath,
  isLocal,
  isRemote,
  localIdentity,
  MARKETPLACE_KEYS,
  marketplacesOf,
  marketplaceSources,
  OWNER_KEYS,
  parseSource,
  readTries,
  refOf,
  sameMarketplace,
  shownSource,
} from '../store/sources.ts'
import { pending } from '../tui/pending.ts'
import { interactive } from '../tui/terminal.ts'
import { EXIT, failureOf, InputError } from './answer.ts'
import * as p from './ask.ts'
import { attempt, failureLine, type Fetched, fetchMarketplace, storeMarketplace, updatesLine } from './refresh.ts'
import { commit, sync } from './sync.ts'

const HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ACTIONS = ['add', 'remove', 'update', 'init', 'check']

function fromGh(): string | undefined {
  try {
    const login = execFileSync('gh', ['api', 'user', '--jq', '.login'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 10_000,
    })
      .trim()
      .toLowerCase()

    return HANDLE.test(login) ? login : undefined
  } catch {
    return undefined
  }
}

async function handle(homes: Homes, state: Installed, owner?: string): Promise<string> {
  if (state.author) {
    return state.author
  }

  if (owner !== undefined && !(HANDLE.test(owner.toLowerCase()) && owner.length <= 39)) {
    throw new InputError(msg.notHandle(owner))
  }

  let author = owner?.toLowerCase() ?? fromGh()

  if (!author) {
    if (!interactive()) {
      throw new Error(msg.handleNeeded())
    }

    const typed = await p.text({
      message: msg.handlePrompt(),
      validate: (value) =>
        HANDLE.test((value ?? '').toLowerCase()) && (value ?? '').length <= 39 ? undefined : msg.handleInvalid(),
    })

    if (p.isCancel(typed)) {
      throw new Error(msg.noHandle())
    }

    author = typed.toLowerCase()
  }

  writeInstalled(homes, { ...state, author })
  console.log(msg.authorNamed(author))

  return author
}

export function commonsFor(cacheHome: CacheHome): Commons {
  return readCommons(cacheHome)
}

export function withMarketplaces(
  state: Installed,
  marketplaces: string[],
  updates: Record<string, boolean>,
): Installed {
  const { updates: _, ...rest } = state

  const kept = Object.entries(updates).filter(
    ([source, on]) => isRemote(source) && marketplaces.includes(source) && on !== autoUpdates(source, {}),
  )

  return { ...rest, marketplaces, ...(kept.length > 0 ? { updates: Object.fromEntries(kept) } : {}) }
}

function nameTaken(homes: Homes, sources: string[], source: string, name: string): string | undefined {
  return sources.find((s) => s !== source && !sameMarketplace(s, source) && nameOf(homes, s) === name)
}

function unclaimed(homes: Homes, state: Installed, source: string, name: string): string[] {
  const sources = marketplacesOf(state.marketplaces)
  const taken = nameTaken(homes, sources, source, name)

  if (taken) {
    throw new Error(msg.nameTaken(name, shownSource(taken)))
  }

  return sources
}

function register(homes: Homes, source: string, name: string, auto?: boolean): void {
  const state = readInstalled(homes)
  const sources = unclaimed(homes, state, source, name)
  const updates = auto === undefined ? { ...state.updates } : { ...state.updates, [source]: auto }
  writeInstalled(homes, withMarketplaces(state, sources.includes(source) ? sources : [...sources, source], updates))
}

async function askAuto(id: string): Promise<boolean> {
  if (!interactive()) {
    return false
  }

  const yes = await p.confirm({
    message: msg.autoPrompt(id),
    initialValue: false,
  })

  if (p.isCancel(yes)) {
    throw new Error(msg.noAnswer())
  }

  return yes
}

async function fetching(source: string): Promise<Fetched> {
  const line = await pending(msg.fetching(shownSource(source)))

  try {
    return await fetchMarketplace(source)
  } finally {
    line.done()
  }
}

async function repin(homes: Homes, was: string, source: string): Promise<Fetched> {
  const fetched = await fetching(source)
  const state = readInstalled(homes)
  const sources = unclaimed(homes, state, source, fetched.id)
  const { [was]: auto, ...others } = state.updates ?? {}
  const updates = auto === undefined ? others : { ...others, [source]: auto }
  storeMarketplace(homes.cacheHome, fetched)
  writeInstalled(
    homes,
    withMarketplaces(
      state,
      sources.map((s) => (s === was ? source : s)),
      updates,
    ),
  )

  return fetched
}

async function addSource(homes: Homes, arg: string): Promise<{ source: string; id: string; fresh: boolean }> {
  const source = parseSource(arg)
  const sources = marketplacesOf(readInstalled(homes).marketplaces)

  if (sources.includes(source)) {
    console.log(msg.alreadyAdded(shownSource(source)))

    return { source, id: nameOf(homes, source) ?? source, fresh: false }
  }

  const was = isRemote(source) ? sources.find((s) => isRemote(s) && sameMarketplace(s, source)) : undefined

  if (was) {
    const fetched = await repin(homes, was, source)
    console.log(msg.moved(fetched.id, refOf(source), shownSource(source), fetched.entries.length))

    return { source, id: fetched.id, fresh: false }
  }

  if (isLocal(source)) {
    const id = marketplaceId(localIdentity(source))
    register(homes, source, id)
    const count = readMarketplaceDir(source, id).entries.length
    console.log(msg.addedLocal(id, shownSource(source), count))

    return { source, id, fresh: true }
  }

  const fetched = await fetching(source)
  const auto = await askAuto(fetched.id)
  unclaimed(homes, readInstalled(homes), source, fetched.id)
  storeMarketplace(homes.cacheHome, fetched)
  register(homes, source, fetched.id, auto)
  const count = fetched.entries.length
  console.log(msg.added(fetched.id, shownSource(source), count, auto))

  return { source, id: fetched.id, fresh: true }
}

async function addMarketplace(arg: string): Promise<void> {
  const homes = homesOf()
  const { source, id, fresh } = await addSource(homes, arg)

  if (!fresh) {
    return
  }

  console.log(isLocal(source) ? msg.pickLocal() : msg.pickRemote(id))
}

export function dropCache(cacheHome: CacheHome, source: string): void {
  if (isRemote(source)) {
    rmSync(cachePath(cacheHome, source), { force: true })
  }
}

function removeMarketplace(name: string): void {
  const homes = homesOf()
  const state = readInstalled(homes)
  const sources = marketplacesOf(state.marketplaces)
  const source = sources.find((s) => nameOf(homes, s) === name) ?? sources.find((s) => s === parseSourceOrNot(name))

  if (!source) {
    throw new Error(msg.noMarketplace(name))
  }

  const id = nameOf(homes, source)
  const kept = state.palettes.filter((n) => publisherOf(n) === id)
  const remaining = sources.filter((s) => s !== source)
  const next = withMarketplaces(state, remaining, state.updates ?? {})
  writeInstalled(homes, next)
  commit(homes, readMarketplaces(homes), state, next)
  dropCache(homes.cacheHome, source)
  console.log(msg.removed(id ?? name, shownSource(source)))

  if (kept.length > 0) {
    console.log(msg.keptNote(kept))
  }
}

function parseSourceOrNot(arg: string): string | undefined {
  try {
    return parseSource(arg)
  } catch {
    return undefined
  }
}

export function lastUpdate(homes: Homes, source: string, tries = readTries(), now = Date.now()): string {
  if (isLocal(source)) {
    return msg.alwaysUpToDate()
  }

  const fresh = freshness(homes.cacheHome, source, tries, now)

  switch (fresh.last) {
    case 'failed':
      return msg.updateFailed(ago(fresh.at, now))
    case 'never':
      return msg.neverUpdated()
    case 'fetched':
      return msg.updated(ago(fresh.at, now))
  }
}

function scaffold(dir: string, identity: Identity): void {
  mkdirSync(setsDir(dir), { recursive: true })
  writeAtomic(join(dir, MARKETPLACE_FILE), marketplaceToml(identity))
  writeAtomic(join(dir, 'README.md'), readmeOf(identity))
}

async function askName(): Promise<string> {
  if (!interactive()) {
    throw new Error(msg.noOwnMarketplace())
  }

  const typed = await p.text({
    message: msg.namePrompt(),
    validate: (value) => marketplaceNameProblem((value ?? '').toLowerCase()),
  })

  if (p.isCancel(typed)) {
    throw new Error(msg.noMarketplaceName())
  }

  return typed.toLowerCase()
}

export async function ensureLocal(homes: Homes, into?: string): Promise<LocalMarketplace> {
  const locals = localMarketplaces(homes.configHome)

  if (into) {
    const hit = locals.find((m) => m.name === into || m.id === into || m.dir === parseSourceOrNot(into))

    if (!hit) {
      throw new Error(msg.notLocal(into))
    }

    return hit
  }

  const [only, ...more] = locals

  if (only && more.length === 0) {
    return only
  }

  if (only) {
    throw new Error(
      msg.severalLocal(
        locals.length,
        locals.map((m) => m.name),
      ),
    )
  }

  return newLocal(homes)
}

export async function newLocal(homes: Homes): Promise<LocalMarketplace> {
  const name = await askName()

  return initLocal(homes, defaultLocal(homes.configHome, name), name)
}

async function initLocal(homes: Homes, dir: string, name: string, owner?: string): Promise<LocalMarketplace> {
  const fresh = !existsSync(join(dir, MARKETPLACE_FILE))
  let identity: Identity

  if (fresh) {
    const problem = marketplaceNameProblem(name)

    if (problem) {
      throw new InputError(msg.badMarketplaceName(name, problem))
    }

    if (existsSync(dir) && !(statSync(dir).isDirectory() && readdirSync(dir).length === 0)) {
      throw new Error(msg.notEmpty(dir))
    }

    identity = { owner: await handle(homes, readInstalled(homes), owner), name }
    scaffold(dir, identity)
  } else {
    identity = localIdentity(dir)
  }

  const id = marketplaceId(identity)
  register(homes, dir, id)
  console.log(msg.madeLocal(fresh, id, shownSource(dir)))

  return { dir, ...identity, id }
}

function pathLike(arg: string): boolean {
  return arg.startsWith('.') || arg.startsWith('/') || arg.startsWith('~')
}

async function initMarketplace(arg: string | undefined, owner?: string): Promise<void> {
  const homes = homesOf()

  const name =
    arg && !pathLike(arg) ? arg.toLowerCase() : arg ? basename(parseSource(arg)).toLowerCase() : await askName()

  const dir = arg && pathLike(arg) ? parseSource(arg) : defaultLocal(homes.configHome, name)
  await initLocal(homes, dir, name, owner)
  console.log(msg.initHint())
}

interface Findings {
  errors: string[]
  warnings: string[]
}

function unknownIn(dir: string, files: readonly { path: string }[], keysOf: (file: string, text: string) => string[]) {
  return files.flatMap(({ path }) => {
    let keys: string[]

    try {
      keys = keysOf(path, readFileSync(path, 'utf8'))
    } catch {
      keys = []
    }

    return keys.map((key) => msg.unknownKey(escaped(relative(dir, path)), escaped(key)))
  })
}

function folded(dir: string): string[] {
  let paths: string[]

  try {
    paths = readdirSync(setsDir(dir), { recursive: true, encoding: 'utf8' })
  } catch {
    return []
  }

  return paths
    .filter((path) => path.includes('/') && path.endsWith('.toml'))
    .sort()
    .map((path) => msg.foldedSet(`${SETS_DIR}/${escaped(path)}`, SETS_DIR))
}

function fileIn(dir: string, name: string): boolean {
  try {
    return statSync(join(dir, name)).isFile()
  } catch {
    return false
  }
}

function notFolders(dir: string): string[] {
  return [
    ...(fileIn(dir, SETS_DIR) ? [msg.notFolder(SETS_DIR, 'set')] : []),
    ...(fileIn(dir, WORKS_DIR) ? [msg.notFolder(WORKS_DIR, 'work')] : []),
  ]
}

function againstCommons(
  dir: string,
  entries: readonly PaletteEntry[],
  works: readonly Work[],
  commons: Commons,
): Findings {
  const known = mergeWorks(commons.works, works)
  const findings: Findings = { errors: [], warnings: [] }

  const sets = new Map(
    [...ownIn(dir)].map(([tail, own]) => [tail, msg.at(escaped(relative(dir, own.path)), slugOf(tail))]),
  )

  for (const entry of entries) {
    if (entry.subject === undefined) {
      continue
    }

    const slug = slugOf(entry.name)
    const file = sets.get(tailOf(entry.name)) ?? slug
    const { subject } = entry

    if (commons.works.length > 0 && !aboutOf(known, subject)?.known) {
      findings.errors.push(msg.unknownSubject(file, subject, `works/${workIdOf(subject)}.toml`))
    }
  }

  if (commons.works.length === 0) {
    findings.warnings.push(msg.worksNotLoaded())
  }

  const owners = new Map(
    commons.works.flatMap((w) => [
      ...(w.danbooru ? [[w.danbooru, w.id] as const] : []),
      ...w.characters.flatMap((c) => (c.danbooru ? [[c.danbooru, `${w.id}/${c.id}`] as const] : [])),
    ]),
  )

  for (const work of works) {
    const held = workOf(commons.works, work.id)
    const file = `works/${work.id}.toml`
    const fresh = work.characters.filter((c) => !held?.characters.some((h) => h.id === c.id))

    if (held && fresh.length === 0) {
      findings.warnings.push(msg.commonsHoldsWork(file, work.id))
    } else if (held) {
      findings.warnings.push(
        ...work.characters
          .filter((c) => !fresh.includes(c))
          .map((c) => msg.commonsHoldsCharacter(file, `${work.id}/${c.id}`)),
      )
    }

    const owner = work.danbooru === undefined ? undefined : owners.get(work.danbooru)

    if (!held && work.danbooru !== undefined && owner !== undefined) {
      findings.errors.push(msg.tagTaken(file, work.id, quoted(work.danbooru), owner))
    } else if (!held && work.danbooru !== undefined) {
      owners.set(work.danbooru, work.id)
    }

    for (const c of fresh) {
      const subject = `${work.id}/${c.id}`
      const owner = c.danbooru === undefined ? undefined : owners.get(c.danbooru)

      if (c.danbooru !== undefined && owner !== undefined && owner !== subject) {
        findings.errors.push(msg.tagTaken(file, subject, quoted(c.danbooru), owner))
      } else if (c.danbooru !== undefined) {
        owners.set(c.danbooru, subject)
      }

      for (const other of c.also ?? []) {
        if (other === work.id || !workOf(known, other)) {
          findings.errors.push(msg.alsoNotWork(file, subject, quoted(other)))
        }
      }
    }
  }

  return findings
}

export function checkMarketplace(arg: string | undefined, commons = commonsFor(cacheHome())): number {
  const dir = arg ? parseSource(arg) : process.cwd()
  const path = join(dir, MARKETPLACE_FILE)

  if (!existsSync(path)) {
    throw new Error(msg.noMarketplaceFile(shownSource(dir), MARKETPLACE_FILE))
  }

  const errors: string[] = []
  const warnings: string[] = []
  let text: string
  let info: ReturnType<typeof localIdentity>

  try {
    text = readFileSync(path, 'utf8')
    info = localIdentity(dir)
  } catch (error) {
    console.error(`  ✗ ${inertLines(messageOf(error))}`)

    return 1
  }

  const doc = parse(text) as Record<string, unknown>
  const owner = need(isRecord(doc.owner) ? doc.owner : undefined, msg.ownerTable())

  for (const key of Object.keys(doc).filter((k) => !MARKETPLACE_KEYS.includes(k))) {
    warnings.push(msg.unknownKey(MARKETPLACE_FILE, escaped(key)))
  }

  for (const key of Object.keys(owner).filter((k) => !OWNER_KEYS.includes(k))) {
    warnings.push(msg.unknownKey(MARKETPLACE_FILE, `owner.${escaped(key)}`))
  }

  if (!info.description) {
    warnings.push(msg.noDescription(MARKETPLACE_FILE))
  }

  const id = marketplaceId(info)

  const { entries, works } = readMarketplaceDir(dir, id, (where, message) =>
    errors.push(
      msg.at(
        escaped(relative(dir, where)),
        message.replace(`${escaped(where)}: `, '').replace(`${escaped(basename(where))}: `, ''),
      ),
    ),
  )

  errors.push(...notFolders(dir), ...folded(dir))
  warnings.push(...unknownIn(dir, setFiles(dir), unknownKeys), ...unknownIn(dir, workFiles(dir), workKeys))

  const findings = againstCommons(dir, entries, works, commons)
  errors.push(...findings.errors)
  warnings.push(...findings.warnings)

  for (const entry of entries) {
    const failing = gateLines(entry).filter((l) => l.startsWith('  ✗'))
    const shown = `${slugOf(entry.name)}${entry.subject ? `  ${entry.subject}` : ''}`
    console.log(msg.checkedEntry(shown, failing))
  }

  for (const line of errors) {
    console.error(`  ✗ ${inertLines(line)}`)
  }

  for (const line of warnings) {
    console.log(`  ! ${inertLines(line)}`)
  }

  console.log(msg.checkSummary(id, entries.length, works.length, errors.length, warnings.length))

  return errors.length > 0 ? 1 : 0
}

export async function runMarketplace(
  action: string,
  args: readonly string[],
  owner?: string,
): Promise<number | undefined> {
  const [arg, ...extra] = args

  if (action !== 'update' && extra.length > 0) {
    throw new InputError(tooManyArguments(extra))
  }

  switch (action) {
    case 'add':
      await addMarketplace(required(action, arg))

      return
    case 'remove':
      removeMarketplace(required(action, arg))

      return
    case 'update':
      return updateMarketplaces(args)
    case 'init':
      await initMarketplace(arg, owner)

      return
    case 'check':
      await refreshCommons(cacheHome()).catch(() => false)

      return checkMarketplace(arg)
    default:
      throw new InputError(msg.unknownAction(action, ACTIONS))
  }
}

function required(action: string, arg: string | undefined): string {
  if (!arg) {
    throw new InputError(action === 'add' ? msg.addNeedsArg() : msg.removeNeedsArg())
  }

  return arg
}

function marketplaceNamed(homes: Homes, sources: string[], name: string): string {
  const hit = sources.find((s) => s === name || shownSource(s) === name || nameOf(homes, s) === name)

  if (!hit) {
    throw new Error(msg.noMarketplace(name))
  }

  return hit
}

export async function updateMarketplaces(asked: readonly string[]): Promise<number> {
  const homes = homesOf()
  const all = marketplaceSources(homes.configHome)
  const named = asked.map((name) => marketplaceNamed(homes, all, name))
  const failures: number[] = []

  const marketplaces = named.length > 0 ? named : all

  if (named.length === 0 && marketplaces.length === 0) {
    console.log(msg.noneToUpdate())
  }

  const kept = (source: string, failure: Error): string => msg.keptCopy(failureLine(source, failure))

  const works = await refreshCommons(homes.cacheHome).catch((failure: Error) => {
    console.log(msg.worksKept(failure.message))

    return false
  })

  if (hasCorpus(homes.cacheHome)) {
    await fetchCorpus(homes.cacheHome).catch((failure: Error) => {
      console.log(msg.schemesKept(failure.message))
    })
  }

  const remote = marketplaces.filter((source) => !isLocal(source))
  const waiting = new Set(remote)
  const line = await pending()

  const show = (): void =>
    line.set(
      msg.updating([...waiting].map(shownSource), remote.length - waiting.size, remote.length),
      (remote.length - waiting.size) / remote.length,
    )

  show()
  await Promise.all(
    remote.map(async (source) => {
      const failure = await attempt(homes, source)
      waiting.delete(source)

      if (waiting.size > 0) {
        show()
      } else {
        line.done()
      }

      if (failure) {
        failures.push(failureOf(failure, false).code)
        line.say(`  ${kept(source, failure)}`)
      }
    }),
  )
  line.done()

  const code = failures.includes(EXIT.network) ? EXIT.network : (failures[0] ?? EXIT.done)

  if (!existsSync(installedPath(homes.configHome))) {
    return code
  }

  if (works) {
    sync(homes, readMarketplaces(homes, false), readInstalled(homes))
  }

  const updates = updatesLine(homes)

  if (updates) {
    console.log(updates)
  }

  return code
}
