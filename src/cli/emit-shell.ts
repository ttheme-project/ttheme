import pkg from '../../package.json' with { type: 'json' }
import { SITES } from '../core/booru-sites.ts'
import { aboutIn, shelvesOf, spoken, type Work, worksFor, worldOrder } from '../core/commons.ts'
import { type PaletteEntry, swatch } from '../core/manifest.ts'
import { marksOf } from '../core/mark.ts'
import type { Mode, Setting } from '../core/mode.ts'
import {
  type EdgeBlock,
  STRIP,
  TUNE,
  TUNE_COLORINGS,
  TUNE_EDGES,
  TUNE_ROWS,
  TUNE_SIZE_LEAST,
  TUNE_SIZE_WHOLE,
  TUNE_SPARE,
  TUNE_TRACK_LEAST,
  TUNE_VALUE_AT,
} from '../core/picture-panel.ts'
import { SCENES } from '../core/scenes.ts'
import type { Colors } from '../core/seeds.ts'
import { BASE, PAIRS } from '../core/slots.ts'
import { TERMINAL_KINDS, type Traits, traitsOf, WIRED, type Wired } from '../core/terminals.ts'
import { OFFICIAL, publisherOf, slugOf } from '../core/theme.ts'
import { CHANNEL } from '../core/version.ts'
import { unquotable } from '../messages/build.ts'
import { edgeBlocked } from '../messages/images.ts'
import { LOOK_SEP, lookParts } from '../store/looks.ts'
import { DEFAULT_PRESET } from '../store/presets.ts'
import { configTemplate, PRESET_SETTINGS, presetTemplate, SETTING_NAMES, SHARED_SETTINGS } from '../store/wiring.ts'
import { cluesZsh, detectZsh, sinceZsh } from '../terminals/emit/detect.ts'
import { WARP_AFTER, WARP_PICTURED, warpPictureLines } from '../terminals/emit/warp.ts'
import { WIRINGS } from '../terminals/index.ts'
import { HUB_CLOSED, HUB_PRESET, HUB_SWITCH, HUB_TABS, HUB_UPDATE } from '../tui/hub.ts'
import { outdatedLines, STANDING_LINES, updatedLine } from '../tui/notice.ts'
import { PREVIEW_KEYS } from '../tui/preview-keys.ts'
import { painter, SPINNER } from '../tui/style.ts'
import { TONE_RULE, toneLine } from '../tui/tone-view.ts'
import { RELEASES } from './release.ts'
import { bannerHead, helpText, VERB_SPECS } from './verbs.ts'

const UNQUOTABLE = /["$`\\]/

interface ZshContext {
  looks?: readonly string[]
  asked?: readonly string[]
  untuned?: readonly PaletteEntry[]
  startup?: string
  preset?: string
  terminals?: readonly string[]
  layer?: Readonly<Record<string, string>>
  tuned?: readonly string[]
  marketplaces?: readonly string[]
  mode?: { worn: Mode; system: boolean; settings: readonly Setting[] }
}

function byWorkName(a: Work, b: Work): number {
  const x = a.name.toLowerCase()
  const y = b.name.toLowerCase()

  return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export interface ShellTables {
  palettes: string
  start: string
}

function specOf(colors: Colors): string {
  return [colors.background, colors.foreground, colors.cursor, colors.selection, ...colors.ansi].join(' ')
}

export function panelTables(): string[] {
  const order = [TUNE.size, TUNE.position, TUNE.opacity, TUNE.colors, TUNE.edge]
  const blocks: EdgeBlock[] = ['bare', 'uncut', 'off', 'failed', 'empty', 'partial', 'fills']

  return [
    `typeset -ga TTHEME_PANEL_LABELS=(${order.map((at) => TUNE_ROWS[at].label).join(' ')})`,
    `typeset -ga TTHEME_PANEL_ROWS=(${order.map((at) => TUNE_ROWS[at].row).join(' ')})`,
    `typeset -ga TTHEME_PANEL_COLORINGS=(${TUNE_COLORINGS.flat().join(' ')})`,
    `typeset -ga TTHEME_PANEL_EDGES=(${TUNE_EDGES.flat().join(' ')})`,
    `typeset -gA TTHEME_EDGE_WHY=(${blocks.map((why) => `${why} '${edgeBlocked(why).replaceAll("'", "'\\''")}'`).join(' ')})`,
    `typeset -gA TTHEME_PANEL=(value ${TUNE_VALUE_AT} spare ${TUNE_SPARE} least ${TUNE_TRACK_LEAST} low ${TUNE_SIZE_LEAST} whole ${TUNE_SIZE_WHOLE} strip ${STRIP.rows} short ${STRIP.short} gap ${STRIP.gap} most ${STRIP.most} step ${STRIP.step} narrowest ${STRIP.narrowest} widest ${STRIP.widest})`,
  ]
}

export function traitTables(): string[] {
  const having = (has: (traits: Traits) => boolean) =>
    TERMINAL_KINDS.filter((terminal) => has(traitsOf(terminal))).join(' ')

  return [
    `typeset -ga TTHEME_FOCUSES=(${having((traits) => traits.focus)})`,
    `typeset -ga TTHEME_LISTENS=(${having((traits) => traits.listens === true)})`,
    `typeset -ga TTHEME_APPEARS=(${having((traits) => traits.appears === 'reports')})`,
    `typeset -ga TTHEME_OS_APPEARS=(${having((traits) => traits.appears === 'os')})`,
    `typeset -ga TTHEME_PROFILES=(${having((traits) => traits.profiles === true)})`,
    `typeset -ga TTHEME_SWITCH_RESETS=(${having((traits) => traits.switchResets === true)})`,
    `typeset -ga TTHEME_UNHELD=(${having((traits) => !traits.holds)})`,
    `typeset -gA TTHEME_FITS=(${TERMINAL_KINDS.flatMap((terminal) => {
      const fits = traitsOf(terminal).fits

      return fits ? [`${terminal} ${fits}`] : []
    }).join(' ')})`,
  ]
}

export function pictureTables(): string[] {
  const having = (has: (id: Wired) => boolean) => WIRED.filter(has).join(' ')

  return [
    `typeset -ga TTHEME_BAKED=(${having((id) => WIRINGS[id].bakes === true)})`,
    `typeset -ga TTHEME_COVERED=(${having((id) => WIRINGS[id].covers === true)})`,
  ]
}

export function shellTables(palettes: PaletteEntry[], works: readonly Work[], context: ZshContext = {}): ShellTables {
  const {
    looks = [],
    asked = [],
    untuned = [],
    startup,
    preset = DEFAULT_PRESET,
    terminals = [],
    layer = {},
    tuned = [],
    marketplaces = [],
    mode = { worn: 'dark', system: false, settings: ['light', 'dark'] },
  } = context

  const bases = new Map(untuned.map((p) => [p.name, p]))
  const shelves = shelvesOf(works)
  const abouts = new Map(palettes.map((p) => [p.name, aboutIn(shelves, p.subject)]))

  for (const p of palettes) {
    const about = abouts.get(p.name)

    for (const field of [
      p.name,
      p.subject ?? '',
      about?.work.name ?? '',
      about?.work.native ?? '',
      ...(about?.character?.native ?? []),
    ]) {
      if (UNQUOTABLE.test(field)) {
        throw new Error(unquotable(p.name, field))
      }
    }
  }

  const pad = Math.max(0, ...palettes.map((p) => p.name.length))
  const entry = (p: PaletteEntry, value: string) => `  ${p.name.padEnd(pad)} "${value}"`
  const names = (list: PaletteEntry[]) => list.map((p) => p.name).join(' ')
  const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`
  const verbs = VERB_SPECS.filter((v) => v.section !== 'setup' && !v.hidden)

  const shelved = [
    ...new Set(
      palettes.flatMap((p) => {
        const about = abouts.get(p.name)

        return about ? worksFor(about) : []
      }),
    ),
  ]
    .map((id) => shelves.byId.get(id) ?? { id, name: id, characters: [] })
    .toSorted(byWorkName)

  const workPad = Math.max(0, ...shelved.map((w) => w.id.length))
  const workName = new Map(shelved.map((w) => [w.id, w.name]))
  const slugs = Map.groupBy(palettes, (p) => slugOf(p.name))
  const slugPad = Math.max(0, ...[...slugs.keys()].map((slug) => slug.length))
  const head = '# Generated by `mise run build` — do not edit.'

  const version = [
    `typeset -g TTHEME_VERSION=${pkg.version}`,
    `typeset -g TTHEME_CHANNEL=${CHANNEL}`,
    `typeset -g TTHEME_OUTDATED=${quote(outdatedLines(painter(false), '%s', '%s', 'ttheme update').join('\n'))}`,
    `typeset -g TTHEME_OUTDATED_COLOR=${quote(outdatedLines(painter(true), '%s', '%s', 'ttheme update').join('\n'))}`,
    `typeset -g TTHEME_UPDATED=${quote(updatedLine(painter(false), '%s', '%s'))}`,
    `typeset -g TTHEME_UPDATED_COLOR=${quote(updatedLine(painter(true), '%s', '%s'))}`,
    `typeset -g TTHEME_RELEASES=${RELEASES}`,
  ]

  const layered = Object.entries(layer).map(([key, value]) => `typeset -g ${key}=${quote(value)}`)
  const table = ['typeset -gA TTHEME_PALETTE=(', ...palettes.map((p) => entry(p, specOf(p))), ')']
  const byName = new Map(palettes.map((p) => [p.name, p]))

  const worn = looks.flatMap((name) => {
    const parts = lookParts(name)
    const p = parts && byName.get(parts.palette)

    return parts && p ? [`  ${name} "${specOf(p)} ${LOOK_SEP}${parts.key}"`] : []
  })

  const lookTable = [
    'typeset -gA TTHEME_LOOK=(',
    ...worn,
    ')',
    `typeset -g TTHEME_LOOKS_ASKED=${quote(asked.join(' '))}`,
  ]

  const order = `typeset -ga TTHEME_ORDER=(${names(worldOrder(palettes, works, 'cast'))})`
  const label = (p: PaletteEntry): string => (slugs.get(slugOf(p.name))?.length === 1 ? slugOf(p.name) : p.name)

  const shelf = (p: PaletteEntry): string => {
    const work = p.subject?.split('/')[0]
    const shown = work ? (workName.get(work) ?? work) : ''

    return shown ? `${publisherOf(p.name)} / ${shown}` : publisherOf(p.name)
  }

  const first = palettes.find((p) => p.name === startup)

  const start = [
    head,
    '# What a new tab reads: palettes.zsh holds the rest, read the first time a command needs it.',
    '',
    ...version,
    `typeset -g TTHEME_STARTUP=${startup ?? ''}`,
    '# the preset on, whose config.zsh and pins every tab reads: default is the ones in ~/.config/ttheme itself',
    `typeset -g TTHEME_PRESET=${preset}`,
    `typeset -g TTHEME_OFFICIAL=${OFFICIAL}`,
    `typeset -g TTHEME_STARTUP_OTHER="${first?.other ? specOf(first.other) : ''}"`,
    `typeset -g TTHEME_STARTUP_LABEL="${first ? label(first) : ''}" TTHEME_STARTUP_SHELF="${first ? shelf(first) : ''}"`,
    `typeset -g TTHEME_MODE_WORN=${mode.worn} TTHEME_MODE_SYSTEM=${mode.system ? 1 : 0}`,
    `typeset -ga TTHEME_TERMINALS=(${terminals.join(' ')})`,
    '# the settings config.zsh holds: every tab reads them again when it changes, and the CLI gets them on every call',
    `typeset -ga TTHEME_SETTINGS=(${SETTING_NAMES.join(' ')})`,
    '# the ones the CLI reads from config.zsh alone, so a tab takes them from the file whatever the shell set',
    `typeset -ga TTHEME_SETTINGS_SHARED=(${SHARED_SETTINGS.join(' ')})`,
    '# the ones each preset keeps in its own config.zsh: every other setting comes from ~/.config/ttheme/config.zsh whatever preset is on',
    `typeset -ga TTHEME_SETTINGS_PRESET=(${PRESET_SETTINGS.join(' ')})`,
    ...traitTables(),
    ...pictureTables(),
    `typeset -g TTHEME_WARP_PICTURED=${quote(WARP_PICTURED)} TTHEME_WARP_AFTER=${WARP_AFTER}`,
    `typeset -g TTHEME_WARP_PICTURE=${quote(warpPictureLines('%s', '%s').join('\n'))}`,
    ...layered,
    '',
    '# which terminal a tab runs in (src/core/terminals.ts), in the order detectTerminal asks',
    ...detectZsh(),
    "# whether a terminal's version reaches a trait it has from some version on, from each row's since (src/core/terminals.ts)",
    ...sinceZsh(),
    '# which rows a tab has clues of and which XTVERSION name is which row, to tell an inherited clue from its own',
    ...cluesZsh(),
    '',
    ...table,
    order,
    ...lookTable,
    '',
  ].join('\n')

  const full = [
    head,
    '# Source of truth: the marketplaces this install holds, the built-in one at ttheme-project/marketplace, and the works and characters in aninames.',
    '',
    ...version,
    'typeset -gA TTHEME_STANDING=(',
    ...Object.entries(STANDING_LINES).map(([standing, line]) => `  ${standing} ${quote(line)}`),
    ')',
    `typeset -ga TTHEME_SPINNER=(${SPINNER.join(' ')})`,
    '',
    '# the palette new tabs open with, which the iTerm2 "ttheme: default" profile shows',
    `typeset -g TTHEME_STARTUP=${startup ?? ''}`,
    '',
    '# the mode TTHEME_PALETTE holds, whether TTHEME_MODE is system — a tab whose terminal reports the appearance then follows it at its prompt — and the values TTHEME_MODE takes here',
    `typeset -g TTHEME_MODE_WORN=${mode.worn} TTHEME_MODE_SYSTEM=${mode.system ? 1 : 0}`,
    `typeset -ga TTHEME_MODE_SETTINGS=(${mode.settings.join(' ')})`,
    '',
    '# the terminals ttheme is wired into: a picture change reaches every one of them, from whichever runs the shell',
    `typeset -ga TTHEME_TERMINALS=(${terminals.join(' ')})`,
    '',
    '# the marketplaces this install holds, by the name `ttheme marketplace remove` and `ttheme marketplace update` take: the completion offers them',
    `typeset -ga TTHEME_MARKETPLACES=(${marketplaces.map(quote).join(' ')})`,
    ...(Object.keys(layer).length > 0
      ? ['', "# what a wired terminal's adapter needs to know of it (src/terminals/)", ...layered]
      : []),
    '',
    '# the commands the shell layer knows (src/verbs.ts): help, completion and argument checks read them',
    `typeset -ga TTHEME_VERBS=(${verbs.map((v) => v.name).join(' ')})`,
    `typeset -ga TTHEME_TAB_VERBS=(${verbs
      .filter((v) => v.section === 'tab')
      .map((v) => v.name)
      .join(' ')})`,
    `typeset -ga TTHEME_SHELL_VERBS=(${verbs
      .filter((v) => v.shell)
      .map((v) => v.name)
      .join(' ')})`,
    'typeset -gA TTHEME_VERB_ARGS=(',
    ...verbs.map((v) => `  ${v.name} ${quote(v.args.join(' '))}`),
    ')',
    'typeset -gA TTHEME_VERB_ABOUT=(',
    ...verbs.map((v) => `  ${v.name} ${quote(v.about)}`),
    ')',
    `typeset -g TTHEME_HELP=${quote(helpText(false, true))}`,
    `typeset -g TTHEME_HELP_ALL=${quote(helpText(true, true))}`,
    `typeset -g TTHEME_HELP_HEAD=${quote(bannerHead(painter(true)).join('\n'))}`,
    '',
    '# the screens the bare ttheme switches between (src/hub.ts): the exit status of a screen run by the CLI says where it went',
    `typeset -ga TTHEME_HUB_TABS=(${HUB_TABS.map((tab) => tab.name).join(' ')})`,
    `typeset -ga TTHEME_HUB_TITLES=(${HUB_TABS.map((tab) => tab.title).join(' ')})`,
    `typeset -gi TTHEME_HUB_CLOSED=${HUB_CLOSED} TTHEME_HUB_SWITCH=${HUB_SWITCH} TTHEME_HUB_UPDATE=${HUB_UPDATE} TTHEME_HUB_PRESET=${HUB_PRESET}`,
    '',
    "# preview's help (src/tui/preview-keys.ts): where each line shows, :bar when a bar names it, its group, its keys and what they do",
    'typeset -ga TTHEME_PREVIEW_KEYS=(',
    ...PREVIEW_KEYS.map(
      (k) => `  ${k.where}${k.onBar ? ':bar' : ''} ${quote(k.group)} ${quote(k.keys)} ${quote(k.does)}`,
    ),
    ')',
    '',
    "# the rows of preview's picture panel, which find draws too (src/core/picture-panel.ts)",
    ...panelTables(),
    '',
    '# seed for `ttheme config` when no config.zsh exists yet, and for a preset of its own',
    `typeset -g TTHEME_CONFIG_TEMPLATE='${configTemplate().trimEnd().replaceAll("'", "'\\''")}'`,
    `typeset -g TTHEME_PRESET_TEMPLATE='${presetTemplate().trimEnd().replaceAll("'", "'\\''")}'`,
    '',
    ...table,
    '',
    "# each palette pinned with one of its pictures (~/.config/ttheme/pins): its colors and the picture's key, so a tab tells it from the palette, and every one the pins named when this was written",
    ...lookTable,
    '',
    '# each palette in its other mode, so a tab still showing a palette in the mode it showed before can be told and repainted',
    'typeset -gA TTHEME_PALETTE_OTHER=(',
    ...palettes.flatMap((p) => (p.other ? [entry(p, specOf(p.other))] : [])),
    ')',
    '',
    "# each palette's mark, `>ω` (src/core/mark.ts): its cursor, selection and foreground, each lifted until it reads 3:1 on the palette's background — the hub draws the eye in the third, the upper arm's, and the mouth in the first",
    'typeset -gA TTHEME_MARK_INKS=(',
    ...palettes.map((p) => entry(p, marksOf(p.background, p.foreground, p.cursor, p.selection).join(' '))),
    ')',
    '',
    "# the palettes whose colors your tuning moves off their marketplace's (tone.json): lists mark them, and preview's panel offers to reset them",
    `typeset -ga TTHEME_TUNED=(${palettes.flatMap((p) => (tuned.includes(p.name) ? [p.name] : [])).join(' ')})`,
    '',
    "# each palette's colors as preview's panel lists them (src/tui/tone-view.ts): the head's longer note, empty while nothing is tuned, and its shorter one, then each of the twenty colors as OKLCH, marked x where a contrast check fails, t where your tuning moved it and - otherwise, |-separated",
    'typeset -gA TTHEME_TONE=(',
    ...palettes.map((p) => entry(p, toneLine(bases.get(p.name) ?? p, p))),
    ')',
    "# the names down the side of preview's panel (src/core/slots.ts), and the column and label of each part of its ANSI rule",
    `typeset -ga TTHEME_TONE_NAMES=(${[...BASE, ...PAIRS].join(' ')})`,
    `typeset -ga TTHEME_TONE_RULE=(${TONE_RULE.flatMap(([col, label]) => [col, quote(label)]).join(' ')})`,
    '',
    '# every palette by work, each work by name and its characters in the order the commons lists them, the palettes of no work after: new tabs cycle through it and TTHEME_SORT=cast lists it',
    order,
    '',
    "# the same palettes with each work's characters by name: TTHEME_SORT=abc lists them this way",
    `typeset -ga TTHEME_ABC=(${names(worldOrder(palettes, works, 'abc'))})`,
    '',
    '# what each palette is of: a work, or a work and its character (authority/works/<work>.toml in aninames) — a palette of neither is an original, listed under its marketplace',
    'typeset -gA TTHEME_SUBJECT=(',
    ...palettes.flatMap((p) => (p.subject ? [entry(p, p.subject)] : [])),
    ')',
    '',
    "# the other works a palette's character appears in, whose shelves list it too",
    'typeset -gA TTHEME_ALSO=(',
    ...palettes.flatMap((p) => {
      const also = abouts.get(p.name)?.character?.also

      return also ? [entry(p, also.join(' '))] : []
    }),
    ')',
    '',
    '# the works that hold a listed palette, by name, with their names and original-language titles',
    `typeset -ga TTHEME_WORKS=(${shelved.map((w) => w.id).join(' ')})`,
    'typeset -gA TTHEME_WORK_NAME=(',
    ...shelved.map((w) => `  ${w.id.padEnd(workPad)} "${w.name}"`),
    ')',
    'typeset -gA TTHEME_WORK_NATIVE=(',
    ...shelved.flatMap((w) => (w.native ? [`  ${w.id.padEnd(workPad)} "${w.native}"`] : [])),
    ')',
    '',
    '# each palette name as typed without its marketplace, and the palettes it names: `ttheme use rei` takes the one there is, and asks which when there are more',
    'typeset -gA TTHEME_SHORT=(',
    ...[...slugs].map(([slug, list]) => `  ${slug.padEnd(slugPad)} "${names(list)}"`),
    ')',
    '',
    "# the character's names in its original language, |-separated, and as its booru tag spells it: preview searches both",
    'typeset -gA TTHEME_NATIVE_NAMES=(',
    ...palettes.flatMap((p) => {
      const native = abouts.get(p.name)?.character?.native

      return native ? [entry(p, native.join('|'))] : []
    }),
    ')',
    'typeset -gA TTHEME_CHARACTER=(',
    ...palettes.flatMap((p) => {
      const tag = abouts.get(p.name)?.character?.danbooru

      return tag && !UNQUOTABLE.test(tag) ? [entry(p, spoken(tag))] : []
    }),
    ')',
    '',
    '# the example scenes preview draws beside the list (src/scenes.ts), each line as «role»text runs',
    `typeset -ga TTHEME_SCENES=(${SCENES.map((scene) => scene.name).join(' ')})`,
    ...SCENES.flatMap((scene, i) => [
      `typeset -ga TTHEME_SCENE_${i + 1}=(`,
      ...scene.lines.map((line) => `  ${quote(line)}`),
      ')',
    ]),
    '',
    "# each booru's ANSI color, which marks a link to one of its posts",
    `typeset -gA TTHEME_SITE_ANSI=(${SITES.map((site) => `${site.name} ${site.ansi}`).join(' ')})`,
    '',
    '# the terminals that open OSC 8 links (src/core/terminals.ts)',
    `typeset -ga TTHEME_LINKS=(${TERMINAL_KINDS.filter((terminal) => traitsOf(terminal).links).join(' ')})`,
    '',
    '# the six colors a list row shows: foreground, cursor and selection, then red, green and blue',
    'typeset -gA TTHEME_SWATCH=(',
    ...palettes.map((p) => entry(p, swatch(p).join(' '))),
    ')',
    '',
    "# each palette's name as a list shows it, its slug where no other palette has that slug, and the shelf a tab names it under",
    'typeset -gA TTHEME_LABEL=(',
    ...palettes.map((p) => entry(p, label(p))),
    ')',
    'typeset -gA TTHEME_SHELF=(',
    ...palettes.map((p) => entry(p, shelf(p))),
    ')',
    '',
  ].join('\n')

  return { palettes: full, start }
}
