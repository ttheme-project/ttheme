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

export function section(id: 'tabs' | 'pictures' | 'screens' | 'updates' | 'find' | 'sites'): string {
  return {
    tabs: 'Tabs',
    pictures: 'Pictures',
    screens: 'Screens',
    updates: 'Updates',
    find: 'Find',
    sites: 'Find sites',
  }[id]
}

export const LABELS = {
  TTHEME_MODE: 'Mode',
  TTHEME_TAB_PALETTE: 'New tabs',
  TTHEME_TAB_COLOR: 'Tab color',
  TTHEME_ANNOUNCE: 'Notice',
  TTHEME_BG_BLUR: 'Blur',
  TTHEME_BG_STICKER: 'Sticker',
  TTHEME_BG_COLORS: 'Colors',
  TTHEME_GROUP: 'Group',
  TTHEME_SORT: 'Sort',
  TTHEME_MOUSE: 'Mouse',
  TTHEME_HELP_BOX: 'Help box',
  TTHEME_KEYS: 'Key symbols',
  TTHEME_FX: 'Search hint',
  TTHEME_AUTO_UPDATE: 'Auto-update',
  TTHEME_MARKETPLACE_LOOKUP: 'Marketplace list',
  TTHEME_NAME_LOOKUP: 'Name lookup',
  TTHEME_FIND_CUTOUTS: 'Cutout tags',
  TTHEME_FIND_HOSTS: 'Hosts',
} as const

export const ABOUT = {
  TTHEME_MODE: 'The mode every palette shows in',
  TTHEME_TAB_PALETTE: 'The palette a new tab opens with',
  TTHEME_TAB_COLOR: 'The tab of a tab wearing a palette, in iTerm2, kitty, Konsole and Windows Terminal',
  TTHEME_ANNOUNCE: 'The palette notice under "Last login:" in a new tab',
  TTHEME_BG_BLUR: 'Softens the background pictures behind the text',
  TTHEME_BG_STICKER:
    "The white edge around a picture that stands on its own, save one whose Edge you picked in Preview's panel",
  TTHEME_BG_COLORS: 'The colors a new background picture is drawn in, Preview switches each picture later',
  TTHEME_GROUP: 'How the lists in Preview and Browse shelve the palettes',
  TTHEME_SORT: "A work's characters in the lists",
  TTHEME_MOUSE: "The pointer, clicks, the wheel and drags in ttheme's screens",
  TTHEME_HELP_BOX: "The keys no bar names, in a box on ttheme's screens",
  TTHEME_KEYS: "How ttheme's screens write keys",
  TTHEME_FX: 'How the example in a search box comes in',
  TTHEME_AUTO_UPDATE: 'Checks in the background, once a day',
  TTHEME_MARKETPLACE_LOOKUP: "The list of every marketplace in Browse's Search marketplace",
  TTHEME_NAME_LOOKUP: "Titles typed in Browse's Search marketplace, and the list of works init and update read",
  TTHEME_FIND_CUTOUTS: 'The tags each site calls a transparent cutout, as site=tag,tag pairs',
  TTHEME_FIND_HOSTS: 'Another address for a site find asks, as site=https://host pairs',
} as const

const NOTE_TEXT = {
  'TTHEME_MODE:system': 'Follows the system as it changes',
  'TTHEME_MODE:light': 'Every palette in its light mode',
  'TTHEME_MODE:dark': 'Every palette in its dark mode',
  'TTHEME_TAB_PALETTE:off': 'New tabs keep the terminal theme',
  'TTHEME_TAB_PALETTE:seq': 'New tabs rotate through the palettes',
  'TTHEME_TAB_COLOR:on': "In the palette's cursor color",
  'TTHEME_TAB_COLOR:off': 'Left to your profile and config',
  'TTHEME_ANNOUNCE:1': 'Shows the palette notice',
  'TTHEME_ANNOUNCE:0': 'Silences the palette notice',
  'TTHEME_BG_BLUR:0': 'Pictures stay sharp',
  'TTHEME_BG_BLUR:1': 'Pictures soften a little',
  'TTHEME_BG_BLUR:2': 'Pictures soften',
  'TTHEME_BG_BLUR:3': 'Pictures blur',
  'TTHEME_BG_BLUR:4': 'Pictures blur well',
  'TTHEME_BG_STICKER:on': 'A white edge, like a sticker',
  'TTHEME_BG_STICKER:off': 'The edge it was cut with',
  'TTHEME_BG_COLORS:original': 'A new picture keeps its own colors',
  'TTHEME_BG_COLORS:tone': 'Tinted in a color of its palette',
  'TTHEME_GROUP:work': 'Shelved by work',
  'TTHEME_GROUP:marketplace': 'By marketplace, each holding its works',
  'TTHEME_SORT:abc': 'By name',
  'TTHEME_SORT:cast': "In the order the work's list names them",
  'TTHEME_MOUSE:on': "The pointer works in ttheme's screens",
  'TTHEME_MOUSE:off': 'The terminal keeps the mouse, a drag selects text',
  'TTHEME_HELP_BOX:on': 'The keys no bar names stay on screen',
  'TTHEME_HELP_BOX:off': 'Those keys show only behind ?',
  'TTHEME_KEYS:auto': '⌃ ⌥ ⇧ on a Mac, ctrl+ elsewhere and over ssh',
  'TTHEME_KEYS:mac': '⌃ ⌥ ⇧ ↩ ⎋ everywhere',
  'TTHEME_KEYS:text': 'ctrl+r, esc and the like everywhere',
  'TTHEME_FX:typewriter': 'The example types itself',
  'TTHEME_FX:decode': 'The example decodes',
  'TTHEME_FX:glitch': 'The example glitches in',
  'TTHEME_AUTO_UPDATE:on': 'Marketplaces daily, a newer ttheme a day after it shows',
  'TTHEME_AUTO_UPDATE:off': 'Both wait for `ttheme update`',
  'TTHEME_MARKETPLACE_LOOKUP:on': 'Downloads the list as Search opens',
  'TTHEME_MARKETPLACE_LOOKUP:off': 'Waits for space',
  'TTHEME_NAME_LOOKUP:aninames': 'A title in any language finds its work',
  'TTHEME_NAME_LOOKUP:off': 'Matches the text alone',
  'TTHEME_FIND_RATING:safe': 'Rated general or safe',
  'TTHEME_FIND_RATING:questionable': 'Rated sensitive or questionable',
  'TTHEME_FIND_RATING:explicit': 'Rated explicit',
  'TTHEME_FIND_BLOCK:nudity': 'Left out when tagged with nudity',
  'TTHEME_FIND_BLOCK:underwear': 'Left out when tagged with underwear',
  'TTHEME_FIND_HIDE:comic': 'Comic pages',
  'TTHEME_FIND_HIDE:monochrome': 'Black and white',
  'TTHEME_FIND_HIDE:sketch': 'Sketches',
  'TTHEME_FIND_HIDE:chibi': 'Chibi drawings',
  'TTHEME_FIND_POSTS:all': 'Every post of the character',
  'TTHEME_FIND_POSTS:cutouts': 'Only the transparent cutouts',
  'TTHEME_FIND_SOLO:on': 'Posts tagged solo, the character alone',
  'TTHEME_FIND_SOLO:off': 'Every post',
  'TTHEME_FIND_PNG:off': 'Any file',
  'TTHEME_FIND_PNG:on': 'PNG originals only',
  'TTHEME_FIND_MIN_SCORE:off': 'No lowest score',
  'TTHEME_FIND_MIN_SIZE:off': 'Any size',
  'TTHEME_FIND_ORDER:fit': 'By how well each makes a backdrop',
  'TTHEME_FIND_ORDER:newest': 'Newest first',
  'TTHEME_FIND_ORDER:score': 'Highest score first',
  'TTHEME_FIND_SETS:fold': 'Runs of one picture show as one tile',
  'TTHEME_FIND_SETS:show': 'Each post shows',
  'TTHEME_FIND_REMOVE_BG:on': 'Cuts the character out with macOS Vision',
  'TTHEME_FIND_REMOVE_BG:off': 'Leaves the picture as it is',
  'TTHEME_FIND_SITES:danbooru': 'Answers only a request with your user number',
  'TTHEME_FIND_SITES:zerochan': 'Asks every request to carry your username',
} as const

const SHOWN_TEXT = {
  'TTHEME_ANNOUNCE:1': 'on',
  'TTHEME_ANNOUNCE:0': 'off',
  'TTHEME_BG_BLUR:0': 'off',
  'TTHEME_BG_COLORS:tone': 'tinted',
  'TTHEME_SORT:abc': 'A-Z',
  'TTHEME_SORT:cast': 'cast order',
} as const

const NOTES = new Map(Object.entries(NOTE_TEXT))
const SHOWN = new Map(Object.entries(SHOWN_TEXT))

export function noteOf(name: string, value: string): string | undefined {
  return NOTES.get(`${name}:${value}`)
}

export function shownOf(name: string, value: string): string | undefined {
  return SHOWN.get(`${name}:${value}`)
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
      TTHEME_FIND_ZEROCHAN_USER: 'your name',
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
  | 'tabs'
  | 'newTabs'
  | 'terminals'
  | 'pictures'
  | 'newPictures'
  | 'lists'
  | 'screens'
  | 'updates'
  | 'browse'
  | 'find'

export function when(on: When): string {
  return {
    tabs: 'Every open tab takes it once saved',
    newTabs: 'New tabs take it',
    terminals: 'Tabs take it once saved',
    pictures: 'Saving draws every picture again',
    newPictures: 'New pictures take it',
    lists: 'The lists in Preview and Browse take it',
    screens: 'Every screen takes it, this one at once',
    updates: 'The next check in the background takes it',
    browse: "Browse's Search marketplace takes it",
    find: 'The next find takes it',
  }[on]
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

export function heldLead(name: string): string {
  return `${name} is set in your shell, which wins over config.zsh`
}

export function heldMore(): string {
  return 'Change it where your shell sets it, such as .zshrc, or unset it'
}

export function stepsOrTypes(): string {
  return '←→ steps, enter types any number'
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

export function saved(path: string): string {
  return `Saved  ${path}`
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

export function movePage(): string {
  return 'Move a page, or to either end'
}

export function changeIt(): string {
  return 'Change it, or move between ticks'
}

export function tickIt(): string {
  return 'Change it, or tick one'
}

export function typeIt(): string {
  return 'Type a text or a number'
}

export function filterList(): string {
  return 'Filter by name or section'
}

export function clearFilter(): string {
  return 'Clear the filter'
}

export function saveAll(): string {
  return 'Save every change'
}

export function leaveConfig(): string {
  return 'Leave, asking first when something is unsaved'
}

export function switchTo(tab: string): string {
  return `Switch to ${tab}`
}

export function closeHelp(): string {
  return 'Close help'
}

export function legendChanged(): string {
  return 'Changed, not saved yet'
}

export function legendPicked(): string {
  return 'The value it holds'
}
