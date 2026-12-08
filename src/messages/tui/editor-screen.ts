export const editorWords = {
  base: 'Base',
  ansi: 'ANSI',
  normal: 'Normal 0–7',
  bright: 'Bright 8–15',
  scope: 'Scope',
  seeds: 'Seeds',
  sample: 'Sample',
  sampleOf: 'what the seeds grow',
  hue: 'Hue',
  bands: 'bands',
  lightness: 'Lightness',
  chroma: 'Chroma',
  levels: '● normal  ○ bright',
  color: 'Color',
  relations: 'Relations',
  switch: 'switch',
  usesBelow: 'Uses underlined below',
  filter: 'Type to filter',
  takeFrom: 'Take colors from',
  unsaved: 'unsaved',
  reset: 'Reset',
  title: 'ttheme palette editor',
  allGood: 'Every accent keeps its role and its bright',
}

export const ANSI_SHORT = ['Bk', 'Rd', 'Gr', 'Ye', 'Bl', 'Ma', 'Cy', 'Wh']

export function scopeNote(n: number): string {
  return n > 1 ? `${n} colors move by the same step, each keeping its own color` : 'This color moves alone, a adds more'
}

export function seedsAbout(): string[] {
  return [
    'Seven seeds grow all twenty colors, each accent on the hue its ANSI role reads as',
    'Whatever the seeds, they pass every contrast check',
    'enter moves on to tune each color, and the seeds stay behind',
  ]
}

export function driftNote(name: string, from: string, to: string, gap: string, sep: string): string {
  return `${name} ${from}° → bright ${to}°${sep}${gap}° apart${sep}≤ 25°`
}

export function outsideNote(name: string, hue: string, over: string, role: string, sep: string): string {
  return `${name} ${hue}°${sep}${over}° outside ${role}`
}

export function lookalikeNote(a: string, b: string): string {
  return `${a} and ${b.toLowerCase()} read as one color`
}

export function confusionNote(a: string, b: string): string {
  return `${a} and ${b.toLowerCase()} read as one to a deuteranope`
}

export function noMatch(typed: string): string {
  return `No palettes match '${typed}'`
}

export function pictureCount(mark: string, n: number): string {
  return `${mark} ${n} ${n === 1 ? 'picture' : 'pictures'}`
}

export function tooSmall(minCols: number, minRows: number, cols: number, rows: number): string {
  return `Needs ${minCols}×${minRows}, now ${cols}×${rows}`
}

export const smallWords = {
  question: 'Save changes?',
  save: 'save',
  discard: 'discard',
  keep: 'keep editing',
  cancel: 'esc cancel',
}

export const quitFoot = {
  badge: 'EDIT (QUIT)',
  lead: 'Save changes?',
  choose: 'choose',
  confirm: 'confirm',
  save: 'save',
  discard: 'discard',
  keep: 'keep editing',
}

export const typeFoot = {
  badge: 'EDIT (TYPE)',
  lead: '#rrggbb, rgb(r g b) or oklch(l c h)',
  set: 'set',
  clear: 'clear',
  back: 'back',
}

export const openFoot = {
  badge: 'EDIT (OPEN)',
  palette: 'palette',
  filter: 'filter',
  take: 'take its colors',
  close: 'close',
}

export const menuFoot = { move: 'move', choose: 'choose', close: 'close' }

export function menuBadge(exporting: boolean): string {
  return exporting ? 'EDIT (EXPORT)' : 'EDIT (IMPORT)'
}

export const beforeFoot = {
  badge: 'EDIT (BEFORE)',
  lead: 'The colors you started from',
  back: 'back',
  yours: 'back to yours',
}

export const seedsFoot = {
  badge: 'EDIT (SEEDS)',
  move: 'move',
  change: 'change',
  five: 'by 5',
  tune: 'tune colors',
  open: 'open a palette',
  find: 'find picture',
  keys: 'keys',
  cancel: 'cancel',
}

export const tuneFoot = {
  badge: 'EDIT (TUNE)',
  undo: 'undo',
  reset: 'reset',
  scope: 'scope',
  type: 'type',
  keep: 'keep',
  cancel: 'cancel',
}

export function tuneRatio(contrast: boolean): string {
  return contrast ? 'ratio' : 'C'
}

export function tuneJump(contrast: boolean): string {
  return contrast ? 'ratio' : 'jump'
}

export const inspectFoot = {
  badge: 'EDIT (INSPECT)',
  move: 'move',
  tab: 'tab',
  go: 'go to color',
  back: 'back',
}

export const listFoot = {
  badge: 'EDIT',
  move: 'move',
  side: 'normal or bright',
  tune: 'tune',
  type: 'type',
  find: 'find picture',
  save: 'save',
  keys: 'keys',
  cancel: 'cancel',
}

export function listView(slotView: boolean): string {
  return slotView ? 'relations' : 'colors'
}
