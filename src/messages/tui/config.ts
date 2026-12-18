type SectionId =
  'general' | 'appearance' | 'interface' | 'network' | 'sites' | 'filters' | 'quality' | 'results' | 'advanced'

function plural(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? '' : 's'}`
}

export function heading(): string {
  return 'Config'
}

export function toSave(n: number): string {
  return `${n} to save`
}

export function filterPlaceholder(example: string | undefined): string {
  return `Search…${example ? ` e.g. ${example}` : ''}`
}

export function noMatch(typed: string): string {
  return `No settings match '${typed}'`
}

const SECTION_TEXT: Record<SectionId, [name: string, about: string]> = {
  general: ['General', 'New tabs, and updates'],
  appearance: ['Appearance', 'How tabs look: palette and picture'],
  interface: ['Interface', "ttheme's own screens"],
  network: ['Network', 'What Browse fetches as you search'],
  sites: ['Sites', "Find's sites and your accounts"],
  filters: ['Filters', 'What find leaves out'],
  quality: ['Quality', 'What a post must reach to show'],
  results: ['Results', 'How find lists and tries on posts'],
  advanced: ['Advanced', 'Site details few people change'],
}

export function section(id: SectionId): string {
  return SECTION_TEXT[id][0]
}

export function sectionAbout(id: SectionId): string {
  return SECTION_TEXT[id][1]
}

export function findGroup(): string {
  return 'Find'
}

export function underFind(name: string): string {
  return `Find: ${name}`
}

export const LABELS = {
  TTHEME_MODE: 'Mode',
  TTHEME_TAB_PALETTE: 'New tabs',
  TTHEME_TAB_COLOR: 'Tab color',
  TTHEME_ANNOUNCE: 'Palette notice',
  TTHEME_BG: 'Pictures',
  TTHEME_BG_BLUR: 'Blur',
  TTHEME_BG_STICKER: 'Edge',
  TTHEME_BG_COLORS: 'Colors',
  TTHEME_GROUP: 'Group',
  TTHEME_SORT: 'Sort',
  TTHEME_MOUSE: 'Mouse',
  TTHEME_HELP_BOX: 'Help box',
  TTHEME_KEYS: 'Key labels',
  TTHEME_FX: 'Search hint',
  TTHEME_AUTO_UPDATE: 'Auto-update',
  TTHEME_MARKETPLACE_LOOKUP: 'Marketplace list',
  TTHEME_NAME_LOOKUP: 'Name lookup',
  TTHEME_FIND_CUTOUTS: 'Cutout tags',
  TTHEME_FIND_HOSTS: 'Site addresses',
} as const

export const ABOUT = {
  TTHEME_MODE: 'Light or dark, for every palette',
  TTHEME_TAB_PALETTE: 'The palette a new tab opens with',
  TTHEME_TAB_COLOR: 'Colors the tab in the tab bar of iTerm2, kitty, Konsole and Windows Terminal',
  TTHEME_ANNOUNCE: 'Names the palette under "Last login:" in a new tab',
  TTHEME_BG: 'The pictures behind the text, in every tab',
  TTHEME_BG_BLUR: 'Softens the pictures behind the text',
  TTHEME_BG_STICKER: 'The edge of a cut-out picture, unless Preview gives it one',
  TTHEME_BG_COLORS: 'The colors a new picture comes in',
  TTHEME_GROUP: 'How Preview and Browse group palettes',
  TTHEME_SORT: "The order of a work's characters",
  TTHEME_MOUSE: "Clicks, the wheel and drags in ttheme's screens",
  TTHEME_HELP_BOX: 'A box of the keys the bottom bar leaves out',
  TTHEME_KEYS: 'How keys are written on screen',
  TTHEME_FX: 'How the example in a search box appears',
  TTHEME_AUTO_UPDATE: 'Updates ttheme and your marketplaces in the background',
  TTHEME_MARKETPLACE_LOOKUP: "Downloads the list of marketplaces for Browse's Search",
  TTHEME_NAME_LOOKUP: 'Finds works by any title, through names.ttheme.dev',
  TTHEME_FIND_CUTOUTS: 'Tags a site uses for transparent cutouts, as site=tag,tag',
  TTHEME_FIND_HOSTS: 'Another address for a site, as site=https://host',
} as const

const FIND_ABOUT_TEXT = {
  TTHEME_FIND_SOLO: 'Only the posts tagged solo, the character alone',
  TTHEME_FIND_ORDER: 'How posts are ordered',
  TTHEME_FIND_SETS: 'The same picture posted again, here or on another site',
  TTHEME_FIND_MIN_SCORE: 'The lowest score to list',
  TTHEME_FIND_MIN_SIZE: 'The shortest side a picture needs, in px',
  TTHEME_FIND_HIDE: 'Leaves out comics, monochrome, sketches or chibi',
  TTHEME_FIND_HIDE_TAGS: 'Leaves out posts with any of these tags, spaced',
  TTHEME_FIND_PNG: 'Only PNG originals',
} as const

const NOTE_TEXT = {
  'TTHEME_MODE:system': 'Follows your system',
  'TTHEME_TAB_PALETTE:off': 'Always the default palette',
  'TTHEME_TAB_PALETTE:seq': 'The next palette each time',
  'TTHEME_TAB_COLOR:on': "The palette's cursor color",
  'TTHEME_TAB_COLOR:off': "Your terminal's own",
  'TTHEME_BG:on': "Each palette's picture",
  'TTHEME_BG:off': 'Colors alone, the picture panel and find still show them',
  'TTHEME_BG_BLUR:0': 'Sharp',
  'TTHEME_BG_STICKER:on': 'A white outline',
  'TTHEME_BG_STICKER:off': 'As it was cut',
  'TTHEME_BG_COLORS:original': 'Its own colors',
  'TTHEME_BG_COLORS:tone': 'In a color of its palette',
  'TTHEME_GROUP:work': 'By work',
  'TTHEME_GROUP:marketplace': 'By marketplace, then work',
  'TTHEME_SORT:abc': 'By name',
  'TTHEME_SORT:cast': 'As the work lists them',
  'TTHEME_MOUSE:on': 'ttheme takes the mouse',
  'TTHEME_MOUSE:off': 'Left to the terminal, a drag selects text',
  'TTHEME_HELP_BOX:on': 'Always shown',
  'TTHEME_HELP_BOX:off': 'Only behind ?',
  'TTHEME_KEYS:auto': '⌃ ⌥ ⇧ on a Mac, ctrl+ elsewhere and over ssh',
  'TTHEME_KEYS:mac': '⌃ ⌥ ⇧ everywhere',
  'TTHEME_KEYS:text': 'ctrl+r, esc and the like everywhere',
  'TTHEME_FX:typewriter': 'Types itself',
  'TTHEME_FX:decode': 'Decodes',
  'TTHEME_FX:glitch': 'Glitches in',
  'TTHEME_AUTO_UPDATE:on': 'Once a day, a new ttheme waits a day',
  'TTHEME_AUTO_UPDATE:off': 'Only with `ttheme update`',
  'TTHEME_MARKETPLACE_LOOKUP:on': 'As Search opens',
  'TTHEME_MARKETPLACE_LOOKUP:off': 'When you press space in Search',
  'TTHEME_NAME_LOOKUP:aninames': 'A title in any language finds its work',
  'TTHEME_NAME_LOOKUP:off': 'Text as typed, palettes listed without works',
  'TTHEME_FIND_RATING:safe': 'Also general',
  'TTHEME_FIND_RATING:questionable': 'Also sensitive',
  'TTHEME_FIND_BLOCK:nudity': 'Tagged nudity',
  'TTHEME_FIND_BLOCK:underwear': 'Tagged underwear',
  'TTHEME_FIND_HIDE:comic': 'Comic pages',
  'TTHEME_FIND_HIDE:monochrome': 'Black and white',
  'TTHEME_FIND_HIDE:sketch': 'Sketches',
  'TTHEME_FIND_HIDE:chibi': 'Chibi drawings',
  'TTHEME_FIND_POSTS:all': 'Every post',
  'TTHEME_FIND_POSTS:cutouts': 'Transparent cutouts only',
  'TTHEME_FIND_SOLO:on': 'Solo posts only',
  'TTHEME_FIND_SOLO:off': 'Every post',
  'TTHEME_FIND_PNG:off': 'Any file',
  'TTHEME_FIND_PNG:on': 'PNG originals only',
  'TTHEME_FIND_MIN_SCORE:off': 'Any score',
  'TTHEME_FIND_MIN_SIZE:off': 'Any size',
  'TTHEME_FIND_ORDER:fit': 'Best backdrops first',
  'TTHEME_FIND_ORDER:newest': 'Newest first',
  'TTHEME_FIND_ORDER:score': 'Highest score first',
  'TTHEME_FIND_SETS:fold': 'One tile for them all',
  'TTHEME_FIND_SETS:show': 'A tile for each post',
  'TTHEME_FIND_REMOVE_BG:on': 'With macOS Vision',
  'TTHEME_FIND_REMOVE_BG:off': 'As it is',
  'TTHEME_FIND_SITES:danbooru': 'Needs your user number',
} as const

const SHOWN_TEXT = {
  'TTHEME_TAB_PALETTE:off': 'fixed',
  'TTHEME_TAB_PALETTE:seq': 'rotate',
  'TTHEME_ANNOUNCE:1': 'on',
  'TTHEME_ANNOUNCE:0': 'off',
  'TTHEME_BG_BLUR:0': 'off',
  'TTHEME_BG_STICKER:on': 'sticker',
  'TTHEME_BG_STICKER:off': 'cut',
  'TTHEME_BG_COLORS:tone': 'tinted',
  'TTHEME_SORT:abc': 'A-Z',
  'TTHEME_SORT:cast': 'cast order',
  'TTHEME_KEYS:mac': 'symbols',
  'TTHEME_FIND_SETS:show': 'show each',
} as const

const NOTES = new Map(Object.entries(NOTE_TEXT))
const SHOWN = new Map(Object.entries(SHOWN_TEXT))
const FIND_ABOUT = new Map(Object.entries(FIND_ABOUT_TEXT))

export function noteOf(name: string, value: string): string | undefined {
  return NOTES.get(`${name}:${value}`)
}

export function shownOf(name: string, value: string): string | undefined {
  return SHOWN.get(`${name}:${value}`)
}

export function findAbout(name: string): string | undefined {
  return FIND_ABOUT.get(name)
}

export function all(): string {
  return 'all'
}

export function blurShown(px: string): string {
  return `${px}px`
}

export function empty(name: string): string {
  return name === 'TTHEME_FIND_CUTOUTS' ? 'built-in' : 'none'
}

export function example(name: string): string {
  return (
    {
      TTHEME_FIND_HIDE_TAGS: 'cosplay multiple_girls',
      TTHEME_FIND_CUTOUTS: 'konachan=transparent,vector',
      TTHEME_FIND_HOSTS: 'danbooru=https://danbooru.donmai.us',
      TTHEME_FIND_DANBOORU_USER: '123456',
    }[name] ?? ''
  )
}

export function notPair(entry: string, pair: string): string {
  return `${entry} is not a ${pair} pair of a site find knows`
}

export function hostPair(): string {
  return 'site=https://host'
}

export function cutoutPair(): string {
  return 'site=tag,tag'
}

export type When =
  | 'preset'
  | 'tabs'
  | 'newTabs'
  | 'terminals'
  | 'pictures'
  | 'newPictures'
  | 'lists'
  | 'screens'
  | 'findPanel'
  | 'findAdvanced'
  | 'none'

export function when(on: When): string {
  return {
    preset: 'Switches every tab on save, and ttheme closes',
    tabs: 'Repaints every open tab on save',
    newTabs: 'From the next new tab',
    terminals: 'Open tabs take it on save',
    pictures: 'Redraws every picture on save',
    newPictures: 'New pictures only, c in Preview changes one',
    lists: 'Also alt+g in Preview',
    screens: 'Shows here at once',
    findPanel: 'Also s in find',
    findAdvanced: 'Also a in find',
    none: '',
  }[on]
}

export function presetLabel(): string {
  return 'Preset'
}

export function presetAbout(): string {
  return 'Settings, pins and the default palette, kept for one place or mood: what you change goes into the one on'
}

export function newPreset(): string {
  return 'New preset'
}

export function newPresetNote(): string {
  return 'enter names it, a copy of the one on'
}

export function presetToMake(): string {
  return 'New, a copy of the one on'
}

export function scope(kind: 'preset' | 'common'): string {
  return kind === 'preset' ? 'Each preset keeps its own' : 'The same in every preset'
}

export function presetCommand(): string {
  return '`ttheme preset`'
}

export function dropLead(name: string): string {
  return `Delete preset ${name}, its settings and pins?`
}

export function dropShort(name: string): string {
  return `Delete ${name}?`
}

export function dropAnswers(): string[] {
  return ['Delete', 'Keep']
}

export function dropped(name: string): string {
  return `Deleted preset ${name}`
}

export function switching(name: string): string {
  return `Switching every tab to ${name}`
}

export function deleteIt(): string {
  return 'Delete the preset chosen'
}

export function defaultIs(shown: string): string {
  return `default ${shown}`
}

export function was(shown: string): string {
  return `was ${shown}`
}

export function fromShell(): string {
  return 'from shell'
}

export function heldLead(): string {
  return 'Your shell sets this, and that wins over config.zsh'
}

export function heldMore(): string {
  return 'Change it there, or unset it'
}

export function oneStays(): string {
  return 'One stays ticked'
}

export function leaveLead(n: number): string {
  return `Save ${plural(n, 'change')} before you leave?`
}

export function leaveShort(n: number): string {
  return `Save ${n}?`
}

export function saving(): string {
  return 'Saving'
}

export function writing(): string {
  return "Writing every terminal's config again"
}

export function saved(paths: readonly string[]): string {
  return `Saved  ${paths.join(', ')}`
}

export function notWritten(path: string): string {
  return `Could not write ${path}`
}

export function tooSmall(rows: number, cols: number, atCols: number, atRows: number): [string, string] {
  return [`Config needs ${cols}×${rows}, this window is ${atCols}×${atRows}`, 'esc leaves']
}

export function moveUpDown(): string {
  return 'Move between settings'
}

export function jumpSection(): string {
  return 'Jump a section'
}

export function moveEnds(): string {
  return 'First or last'
}

export function changeIt(): string {
  return 'Change it, or move between choices'
}

export function tickIt(): string {
  return 'Tick a choice'
}

export function typeIt(): string {
  return 'Type a value'
}

export function filterList(): string {
  return 'Filter the settings'
}

export function clearFilter(): string {
  return 'Clear the filter'
}

export function saveAll(): string {
  return 'Save every change'
}

export function leaveConfig(): string {
  return 'Leave, asking first if unsaved'
}

export function switchTabs(): string {
  return 'Switch tabs'
}

export function closeHelp(): string {
  return 'Close help'
}

export function legendChanged(): string {
  return 'Not saved yet'
}

export function legendPicked(): string {
  return 'Current value'
}

export function leaveAnswers(): string[] {
  return ['Save', 'Discard', 'Stay']
}

export function chooseHint(): string {
  return 'choose'
}
