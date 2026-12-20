import { counted } from '../core/text.ts'
import { row } from './row.ts'

export function installedNote(count: number): string {
  return `\n${counted(count)} installed, open a new tab or reload your terminal config`
}

export function notShareLink(link: string, start: string): string {
  return `${link} is not a share link, one reads ${start}…`
}

export function refusedLine(name: string, why: string): string {
  return `${name} ${why}`
}

export function leftOut(name: string, why: string): string {
  return `ttheme: left ${name} out, since it ${why}`
}

export function alreadyInstalled(names: readonly string[]): string {
  return row('Already installed', names.join(', '))
}

export function addedPalette(name: string): string {
  return `  + ${name}`
}

export function notListed(name: string): string {
  return `No marketplace you added or the index of marketplaces has ${name}`
}

export function notInstalled(name: string): string {
  return `${name} is not installed, \`ttheme add ${name}\` first`
}

export function noneInstalled(): string {
  return 'no palettes installed, `ttheme` picks some'
}

export function alreadyOn(startup: string): string {
  return row('Already on', startup)
}

export function alreadyOff(): string {
  return 'Already off'
}

export function off(startup: string | undefined): string {
  return row(
    'Off',
    `new tabs open in the terminal's own colors${startup === undefined ? '' : `, \`ttheme on\` uses ${startup} again`}`,
  )
}

export function ownProfile(terminal: string): string {
  return `${terminal} new tabs open on your own profile once ${terminal} restarts`
}

export function defaultReloads(name: string, terminals: readonly string[]): string {
  return row('Default', `${name}  ${terminals.join(', ')} open new tabs with it once their config reloads`)
}

export function defaultProfile(terminal: string, profile: string, restart: boolean): string {
  return restart
    ? `${terminal} new tabs open with it once ${terminal} restarts, "${profile}" is now its default profile`
    : `${terminal} new tabs open with it, "${profile}" is its default profile`
}

export function ownThemes(terminal: string): string {
  return `${terminal} new tabs open on your own themes once ${terminal} restarts`
}

export function keepsDefault(terminal: string): string {
  return `${terminal} new tabs keep the last default until a profile picks other themes in its Settings › Profiles › Appearance`
}

export function defaultRestarts(terminal: string): string {
  return `${terminal} new tabs open with it once ${terminal} restarts`
}

export function defaultNowhere(name: string, init: string): string {
  return row('Default', `${name}  no terminal is wired to open with it, \`${init}\` wires one`)
}

export function updateFailed(version: string, reason: string): string {
  return `  ttheme could not update to ${version}: ${reason}`
}

export function drawing(): string {
  return 'Drawing the background pictures'
}

export function drawingStep(done: number, of: number): string {
  return `${drawing()}  ${done}/${of}`
}
