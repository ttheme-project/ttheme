import { type Known, terminalName } from '../core/terminals.ts'
import { row } from './row.ts'

export interface Reload {
  how: 'self' | 'restart'
  what: 'config' | 'settings' | 'profile' | 'colors' | 'themes'
}

export function reloads(name: string, { how, what }: Reload): string {
  return how === 'self'
    ? row(name, `Reloads its ${what} by itself`)
    : row(`Restart ${name}`, `New tabs pick up its ${what}`)
}

export function profileList(name: string, profile: string, where: string): string {
  return row(`${name} profiles`, `A "${profile}" per palette in ${where}`)
}

export interface ProfileDefault {
  restart: boolean
  opens?: string
  shows?: string
}

export function profileDefault(
  name: string,
  profile: string,
  { restart, opens = 'tabs', shows }: ProfileDefault,
): string {
  if (restart) {
    return row(`Restart ${name}`, `New ${opens} open on "${profile}"${shows ? `, which shows ${shows}` : ''}`)
  }

  return row(
    `${name} default`,
    `"${profile}", ${shows ? `which shows ${shows} and ` : 'which '}follows \`ttheme default\``,
  )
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
