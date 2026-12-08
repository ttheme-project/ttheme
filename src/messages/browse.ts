export function notAddedYet(): string {
  return 'not added yet'
}

export function autoChanged(id: string, on: boolean): string {
  return `${id} ${on ? 'updates on its own now' : 'no longer updates on its own'}`
}

export { nothingChanged } from './common.ts'

export function addedPalette(name: string): string {
  return `  + ${name}`
}

export function droppedPalette(name: string): string {
  return `  - ${name}`
}

export function updatedPalette(name: string): string {
  return `  ↑ ${name}`
}
