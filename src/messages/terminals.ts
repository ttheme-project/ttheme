import { type Known, terminalName } from '../core/terminals.ts'
import { row } from './row.ts'

export type Reload = 'config' | 'profile' | 'profiles' | 'themes'

export function restartFor(name: string, what: Reload): string {
  return row(`Restart ${name}`, `New tabs pick up its ${what}`)
}

export function restartDefault(name: string, profile: string, opens = 'tabs'): string {
  return row(`Restart ${name}`, `New ${opens} open on "${profile}"`)
}

export function editBlock(file: string, keys: string, place?: string): string {
  return `Edit ${file}, a ttheme block${place ? ` ${place}` : ''}: ${keys}`
}

export function editFile(file: string, what: string): string {
  return `Edit ${file}, ${what}`
}

export function writeFile(file: string, what: string): string {
  return `Write ${file}, ${what}`
}

export function leftAlone(file: string, why: string, fix?: string): string {
  return `${file} ${why}, ttheme left it alone${fix ? `; ${fix}` : ''}`
}

export function tooOld(terminal: Known, version: string, least: string): string {
  const name = terminalName(terminal)

  return `${name} ${version} is too old: ttheme needs ${name} ${least} or later`
}

export function ownColors(file: string, over: string): string {
  return `${file} sets its own colors, which win over ${over}; remove them to open with ttheme's`
}
