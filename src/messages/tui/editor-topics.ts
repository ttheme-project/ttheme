export const topicGroups = {
  help: 'Help',
  finish: 'Finish',
  picture: 'Picture',
  seeds: 'Seeds',
  move: 'Move',
  contrast: 'Contrast',
  tune: 'Tune a color',
  edit: 'Edit',
  link: 'Link',
  view: 'View',
  palette: 'Palette',
}

export const topicWords = {
  closeHelp: { does: 'Close help' },
  leave: {
    does: 'Leave',
    more: 'Asks first when something changed: y applies, n discards, esc keeps editing, and a second ctrl+c discards',
  },
  findPicture: {
    does: 'Find a picture',
    more: 'Searches the boorus and tries each picture on in these colors',
  },
  showPicture: { does: 'Show or hide the picture' },
  pastePicture: {
    does: 'Paste a picture',
    more: 'Drop a picture on the window, or paste one, its path or its link',
  },
  seedChoose: { does: 'Choose a seed' },
  seedStep: { does: 'Change it by a step' },
  seedBig: { does: 'Change it by five steps', more: 'Ten steps on the hue' },
  seedEnds: { does: 'Set it to either end' },
  seedKeep: {
    does: 'Keep the seeds and tune each color',
    more: 'The seeds stay behind once you move on',
  },
  seedOther: { does: 'Start from another palette' },
  moveColors: { does: 'Move between colors' },
  moveSide: { does: 'Switch between normal and bright' },
  moveEnds: { does: 'Go to the first or last color' },
  moveGroup: { does: 'Go to the base or the ANSI colors' },
  nextMiss: { does: 'Go to the next or previous color that fails' },
  fix: {
    does: 'Fix the colors that fail',
    more: 'Moves only the colors a contrast check fails, as little as it can',
  },
  openPicker: { does: 'Open the picker' },
  lightness: { does: 'Lightness' },
  chroma: { does: 'Chroma' },
  hue: { does: 'Hue by 5, or by 1' },
  lightnessBig: { does: 'Lightness by 5' },
  contrast: {
    more: 'Lightness follows the contrast with the color it is read on, home takes the lowest that passes and 1-9 a ratio',
  },
  jump: {
    does: 'Jump the channel moved last',
    more: 'home / end go to either end, a digit to that tenth of the way',
  },
  scope: {
    does: 'Choose which colors move together',
    more: 'This color, its pair, the normals, the brights or the accents, each keeping its own color and moving by the same step',
  },
  keep: { does: 'Keep', more: 'A click outside the picker keeps too' },
  cancel: { does: 'Cancel the tune', more: 'Every color the tune moved goes back' },
  undo: { does: 'Undo' },
  redo: { does: 'Redo' },
  copy: { does: 'Copy the color' },
  paste: { does: 'Paste a color' },
  resetAll: { does: 'Put every color back' },
  type: {
    does: 'Type a color',
    more: '#rrggbb, rgb(r g b) or oklch(l c h), and a paste works too',
  },
  link: {
    does: 'Link a bright to its normal',
    more: 'Tuning the normal moves a linked bright, and tuning the bright alone unlinks it',
  },
  snap: { does: 'Snap the bright to its normal' },
  relations: {
    does: 'Show the relations',
    more: 'The lightness, chroma and hue of all sixteen ANSI colors at once, and the relations the contrast checks hold',
  },
  sampleTab: {
    does: 'Switch the sample tab',
    more: 'The color under the cursor is underlined where the sample uses it',
  },
  dim: { does: 'Dim what does not use this color' },
  inspect: {
    does: 'Inspect the sample',
    more: 'A click on the sample does the same and a second click or one elsewhere closes it, arrows move, enter goes to the color, esc goes back',
  },
  changedOnly: { does: 'Show only the changed colors' },
  compare: {
    does: 'Compare with where you started',
    more: 'Shows the colors you started from, on the terminal too',
  },
  takePalette: { does: 'Take another palette’s colors' },
  importColors: { does: 'Import colors from a palette or a share code' },
  exportColors: { does: 'Copy the share code, an add command or the set file' },
  apply: {
    does: 'Apply',
    more: 'Saves the colors, keeps them as a version and uses the palette in this tab',
  },
  versions: {
    does: 'Step through applied versions',
    more: 'Loads an older or newer applied version, or the original, and u takes it back',
  },
}

export function chromaMore(off: string): string {
  return `Chroma stops at what sRGB can show, and what lightness or hue took away comes back while you tune, marked ${off}`
}

export function contrastDoes(mark: string): string {
  return `Set lightness by contrast (${mark})`
}

export function putBackDoes(based: string): string {
  return `Put it back ${based}`
}

export function putBackMore(roomy: boolean, off: string): string {
  return `A click on base${roomy ? ` or ${off}` : ''} in the picker does the same`
}

export const legendWords = {
  miss: 'fails a contrast check',
  on: 'changed',
  linked: 'follows its normal',
  off: 'its base color',
  contrast: 'contrast',
}
