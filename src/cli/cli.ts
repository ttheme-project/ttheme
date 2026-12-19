import { parseArgs, type ParseArgsOptionsConfig } from 'node:util'
import pkg from '../../package.json' with { type: 'json' }
import { Cancelled, Signalled } from '../core/cancelled.ts'
import { need } from '../core/need.ts'
import { inertLines } from '../core/text.ts'
import {
  choiceNotTaken,
  connectionStopped,
  failed,
  missingArgument,
  namePalette,
  problemLine,
  runsInShell,
  sharingWorn,
  tooManyArguments,
  unknownCommand,
  unknownOption,
  usageOfCli,
  usageOfVerb,
} from '../messages/cli.ts'
import { colorless } from '../terminals/osc.ts'
import { settleTerminal } from '../terminals/terminal.ts'
import { hubOf, type HubTab } from '../tui/hub.ts'
import { interactive } from '../tui/terminal.ts'
import { cutOff, emit, EXIT, failureOf, InputError } from './answer.ts'
import { runBrowse } from './browse.ts'
import { build } from './build.ts'
import { runConfig } from './config.ts'
import { runCheck, runEdit, runNew, runTone, thisTab } from './craft.ts'
import { runFind } from './find/find.ts'
import { runBake, runFlatten, runImage } from './images.ts'
import { runInfo } from './info.ts'
import { tellQuestions } from './init/ask.ts'
import { runInit } from './init/init.ts'
import { runAdd, runDefault, runOff, runOn, runSync, runUpdate } from './installs.ts'
import { runMarketplace } from './marketplaces.ts'
import { type PaletteFlags, runPalette } from './palette.ts'
import { runPreset } from './preset.ts'
import { runRedraw } from './redraw.ts'
import { autoRefresh } from './refresh.ts'
import { checkLatest, initCommand, startReleaseCheck, tellRelease } from './release.ts'
import { runShare, runShareAsked, type Tone } from './share.ts'
import { runUninstall } from './uninstall.ts'
import { briefText, commandHelp, helpText, VERB_SPECS, type VerbSpec } from './verbs.ts'
import { runWire } from './wire.ts'

interface Flags extends PaletteFlags {
  owner?: string
  yes?: boolean
  prompt?: boolean
  only?: string[]
  fix?: boolean
  from?: string
  tone?: string
}

const REFRESHES = new Set(['add', 'marketplace', 'default', 'on', 'off'])

interface Verb extends VerbSpec {
  run?(args: string[], flags: Flags): Promise<number | undefined> | Promise<void> | number | void
}

const RUNS = new Map<string, Verb['run']>([
  ['default', ([name]) => runDefault(need(name, 'the palette'))],
  ['on', () => runOn()],
  ['off', () => runOff()],
  ['preset', ([name]) => runPreset(name)],
  ['browse', () => runBrowse()],
  ['add', (names, { in: into }) => runAdd(names, into)],
  ['update', () => runUpdate()],
  ['marketplace', ([action, ...rest], { owner }) => runMarketplace(need(action, 'the action'), rest, owner)],
  ['new', ([name], { from, in: into }) => runNew(need(name, 'the name'), from, into)],
  ['edit', async (args) => runEdit(await paletteOf(args, 'edit'))],
  ['check', async (args, { fix }) => runCheck(await paletteOf(args, 'check'), fix)],
  ['palette', ([action, arg], flags) => runPalette(need(action, 'the action'), arg, flags)],
  [
    'share',
    async ([name], { tone }) => {
      const asked: Tone | undefined = tone === 'tuned' || tone === 'original' ? tone : undefined

      if (name !== undefined) {
        return runShare([name], asked)
      }

      if (interactive()) {
        return runShareAsked(asked)
      }

      const worn = process.env.TTHEME_WORN

      if (!worn) {
        throw new UsageError(namePalette(undefined), verbNamed('share'))
      }

      console.error(sharingWorn(worn))

      return runShare([worn], asked)
    },
  ],
  ['init', (_, { yes, prompt }) => runInit({ yes, prompt })],
  ['uninstall', (_, { yes }) => runUninstall(yes)],
  ['wire', ([name]) => runWire(need(name, 'the terminal'))],
  ['info', () => runInfo()],
  ['build', (_, { only }) => build({ only })],
  ['find', ([name]) => runFind(need(name, 'the palette'))],
  ['image', ([name, action, key]) => runImage(need(name, 'the palette'), need(action, 'the action'), key)],
  ['sync', () => runSync()],
  ['redraw', () => runRedraw()],
  ['latest', () => checkLatest()],
  ['tone', ([name, action]) => runTone(need(name, 'the palette'), need(action, 'the action'))],
  [
    'flatten',
    ([source, out, background, opacity, canvas, place, into]) =>
      runFlatten(
        need(source, 'the source'),
        need(out, 'the output'),
        need(background, 'the background'),
        need(opacity, 'the opacity'),
        canvas,
        place,
        into,
      ),
  ],
  [
    'bake',
    ([source, out, canvas, place]) =>
      runBake(
        need(source, 'the source'),
        need(out, 'the output'),
        need(canvas, 'the canvas'),
        need(place, 'the place'),
      ),
  ],
])

export const VERBS: Verb[] = VERB_SPECS.map((spec) => ({ ...spec, run: RUNS.get(spec.name) }))

const SCREENS = new Map<HubTab, () => Promise<number>>([['config', () => runConfig()]])

function screenOf(argv: readonly string[]): (() => Promise<number>) | undefined {
  const hub = hubOf(process.env)

  return hub && argv.length === 1 && argv[0] === hub ? SCREENS.get(hub) : undefined
}

type Invocation =
  | { kind: 'brief' }
  | { kind: 'help'; verb?: Verb; all?: boolean }
  | { kind: 'version' }
  | { kind: 'run'; verb: Verb; args: string[]; flags: Flags }

export class UsageError extends Error {
  readonly verb: Verb | undefined

  constructor(message: string, verb?: Verb) {
    super(message)
    this.verb = verb
  }
}

function verbNamed(name: string): Verb {
  const verb = VERBS.find((v) => v.name === name)

  if (!verb) {
    throw new UsageError(name.startsWith('-') ? unknownOption(name) : unknownCommand(name))
  }

  return verb
}

async function paletteOf([name]: string[], verb: string): Promise<string> {
  const chosen = name ?? (await thisTab())

  if (chosen === undefined) {
    const worn = process.env.TTHEME_WORN
    throw new UsageError(namePalette(worn), verbNamed(verb))
  }

  return chosen
}

function parseFlags(verb: Verb, args: string[]) {
  const options: ParseArgsOptionsConfig = { help: { type: 'boolean', short: 'h' } }

  for (const [name, { type, short, multiple }] of Object.entries(verb.flags ?? {})) {
    options[name] = { type, multiple: multiple === true, ...(short ? { short } : {}) }
  }

  try {
    return parseArgs({ args, options, allowPositionals: true })
  } catch (error) {
    const [message = ''] = (error instanceof Error ? error.message : String(error)).split('. ')
    throw new UsageError(`${message.charAt(0).toLowerCase()}${message.slice(1)}`, verb)
  }
}

export function parse(argv: readonly string[]): Invocation {
  const [first, ...rest] = argv

  if (first === undefined) {
    return { kind: 'brief' }
  }

  if (first === '-h' || first === '--help') {
    return { kind: 'help' }
  }

  if (first === '-v' || first === '--version') {
    return { kind: 'version' }
  }

  if (first === 'help') {
    if (rest[0] === undefined || ['all', 'help', '-h', '--help'].includes(rest[0])) {
      return { kind: 'help', all: rest[0] === 'all' }
    }

    return { kind: 'help', verb: verbNamed(rest[0]) }
  }

  const verb = verbNamed(first)
  const end = rest.indexOf('--')
  const flagged = end === -1 ? rest : rest.slice(0, end)

  if (flagged.includes('-h') || flagged.includes('--help')) {
    return { kind: 'help', verb }
  }

  const parsed = parseFlags(verb, rest)

  if (parsed.values.help) {
    return { kind: 'help', verb }
  }

  for (const [name, { choices }] of Object.entries(verb.flags ?? {})) {
    for (const value of [parsed.values[name] ?? []].flat()) {
      if (choices && !choices.includes(String(value))) {
        throw new UsageError(choiceNotTaken(name, choices, String(value)), verb)
      }
    }
  }

  const args = parsed.positionals
  const least = verb.args.filter((a) => a.startsWith('<')).length
  const most = verb.args.some((a) => a.includes('...')) ? Number.POSITIVE_INFINITY : verb.args.length

  if (args.length < least) {
    throw new UsageError(missingArgument(verb.args[args.length]), verb)
  }

  if (args.length > most) {
    throw new UsageError(tooManyArguments(args.slice(most)), verb)
  }

  const { help: _, ...given } = parsed.values

  return { kind: 'run', verb, args, flags: given }
}

const CRASHES = [TypeError, RangeError, ReferenceError, SyntaxError]
const MACHINE = new Set(['EACCES', 'EPERM', 'EROFS', 'ENOSPC', 'EDQUOT', 'EMFILE', 'ENFILE'])

export function isCrash(error: Error): boolean {
  const code = 'code' in error ? String(error.code) : undefined

  return !cutOff(error) && (CRASHES.some((kind) => error instanceof kind) || (code !== undefined && !MACHINE.has(code)))
}

export async function runCli(argv: readonly string[]): Promise<number> {
  let running: Verb | undefined

  try {
    await settleTerminal()
    const screen = screenOf(argv)

    if (screen) {
      return await screen()
    }

    const call = parse(argv)

    if (call.kind === 'version') {
      console.log(pkg.version)

      return 0
    }

    if (call.kind === 'brief') {
      console.error(briefText(process.stderr.isTTY === true && !colorless()))

      return 1
    }

    if (call.kind === 'help') {
      console.log(
        call.verb
          ? commandHelp(call.verb)
          : helpText(call.all === true, false, process.stdout.isTTY === true && !colorless()),
      )

      return 0
    }

    running = call.verb

    if (!call.verb.run) {
      throw new Error(runsInShell(initCommand()))
    }

    if (REFRESHES.has(call.verb.name) && !(call.verb.name === 'marketplace' && call.args[0] === 'update')) {
      await autoRefresh()
    }

    const code = await call.verb.run(call.args, call.flags)

    if (!call.verb.hidden && !['init', 'uninstall', 'update'].includes(call.verb.name)) {
      startReleaseCheck()
      tellRelease()
      tellQuestions()
    }

    return code ?? 0
  } catch (error) {
    const json = argv.includes('--json')

    if (error instanceof Cancelled) {
      return EXIT.unchanged
    }

    if (error instanceof Signalled) {
      return error.exit
    }

    const thrown = error instanceof Error ? error : new Error(String(error))

    const message = inertLines(cutOff(thrown) ? connectionStopped() : thrown.message)

    const { code, reason } = failureOf(thrown, thrown instanceof UsageError)
    const problems = thrown instanceof InputError ? thrown.problems : []

    if (json) {
      emit({ status: 'error', reason, message, problems })
    }

    if (thrown instanceof UsageError) {
      console.error(
        thrown.verb ? usageOfVerb(thrown.verb.name, message, commandHelp(thrown.verb)) : usageOfCli(message),
      )

      return code
    }

    const detail = process.env.TTHEME_DEBUG ? thrown.stack : undefined
    const listed = problems.map((p) => problemLine(p.path ? inertLines(p.path) : undefined, inertLines(p.problem)))
    console.error(failed(running?.name, detail ? inertLines(detail) : message, listed, isCrash(thrown)))

    return code
  }
}
