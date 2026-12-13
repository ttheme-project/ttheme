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

export function applyButton(): string {
  return 'Apply'
}

export function actionsTitle(): string {
  return ' Actions '
}

export function versionsTitle(): string {
  return 'Versions'
}

export function originalLabel(): string {
  return 'original'
}

export function earlierLabel(): string {
  return 'earlier'
}

export function noVersionsYet(): string {
  return 'Apply keeps a version'
}

export function versionsKeys(): string {
  return '[ ] step'
}

export function resetButton(): string {
  return 'Reset'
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
