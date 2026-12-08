const STROKES = ['mouth', 'upper arm', 'lower arm']

export function baseTitle(): string {
  return ' Base '
}

export function ansiTitle(): string {
  return ' ANSI '
}

export function normalTitle(roomy: boolean): string {
  return roomy ? ' Normal 0–7 ' : ' Normal '
}

export function brightTitle(roomy: boolean): string {
  return roomy ? ' Bright 8–15 ' : ' Bright '
}

export function markTitle(at: number): string {
  return `Mark color ${at + 1} of 3`
}

export function markStroke(at: number): string {
  return `The mark's ${STROKES[at]}`
}

export function markWhere(): string {
  return 'Tab icon, share card'
}

export function markLifted(): string {
  return 'Lifted to 3:1 there'
}

export function shownIn(): string {
  return 'Shown in'
}

export function shownNowhere(): string {
  return 'none'
}

export function whereToggle(): string {
  return 'w where'
}

export function readsNear(lightness: string, ground: boolean): string {
  return `L ${lightness} reads near ${ground ? 'the background' : 'the text'}`
}

export function linkChoices(bright: boolean, on: boolean, other: string, lift: string, sep: string): string[] {
  if (bright) {
    return on
      ? [`⇠ Linked to ${other}${sep}L ${lift}`, `⇠ ${other}${sep}L ${lift}`, `⇠ ${other}`]
      : [`Not linked to ${other}`, 'Not linked']
  }

  return on ? [`Bright follows${sep}L ${lift}`, 'Bright follows'] : ['Its bright moves on its own', 'Moves on its own']
}

export function linkVerb(on: boolean): string {
  return on ? 'unlink' : 'link'
}

export function planeLabel(): string {
  return 'L × C'
}

export function hueLabel(hue: string): string {
  return `H ${hue}°`
}

export function pickerHints(): string {
  return '↑↓ L  ←→ C  shift+←→ H  tab ◐'
}

export function sidebarTitle(): string {
  return 'Colors'
}

export function contrastOk(mark: string): string {
  return `Contrast ${mark}`
}

export function contrastMissed(mark: string, failing: number): string {
  return `Contrast ${mark} ${failing}`
}

export function changedFilter(): string {
  return '⧩ changed'
}

export function unsavedLabel(): string {
  return 'unsaved'
}

export function changedCount(count: number): string {
  return `${count} changed`
}

export function resetButton(): string {
  return 'Reset'
}

export function saveButton(): string {
  return 'Save'
}

export function pictureButton(mark: string, count: number): string {
  return `${mark} ${count > 0 ? `${count} ` : ''}Picture`
}

export function exportButton(): string {
  return 'Export ▾'
}

export function placesTitle(): string {
  return 'Colors here'
}

export function placesKeys(): string {
  return 'enter go to color   esc close'
}

export function placeText(): string {
  return 'text'
}

export function placeGround(): string {
  return 'ground'
}

export function menuTitle(menu: 'export' | 'import'): string {
  return menu === 'export' ? 'Copy' : 'Take from'
}

export function menuItems(menu: 'export' | 'import'): string[] {
  return menu === 'export' ? ['Share code', 'Add command', 'Set file'] : ['Another palette', 'A share code']
}
