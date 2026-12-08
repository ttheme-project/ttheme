import { installed, keptOnUpdate, outdatedBadge, outdatedHead, updated } from '../messages/update.ts'
import { markOf } from './parts.ts'
import { MARKS, type Paint } from './style.ts'

export function advise(lines: readonly string[]): void {
  if (lines.length > 0 && process.stderr.isTTY) {
    process.stderr.write(`${lines.join('\n')}\n`)
  }
}

export function outdatedLines(p: Paint, latest: string, running: string, command: string): string[] {
  if (!p.color) {
    return ['', `${outdatedBadge()}  ${outdatedHead(latest, running)}`, `        \`${command}\` ${keptOnUpdate()}`, '']
  }

  return [
    '',
    `${markOf(p)}  ${p.alert(` ${outdatedBadge()} `)}  ${outdatedHead(p.bold(p.warn(latest)), running)}`,
    `${' '.repeat(14)}${p.bold(command)} ${p.dim(keptOnUpdate())}`,
    '',
  ]
}

export function installedLines(p: Paint, version: string): string[] {
  if (!p.color) {
    return ['', installed(version, '`exec zsh`'), '']
  }

  return ['', `${markOf(p)}  ${p.good(MARKS.ok)} ${installed(p.bold(p.good(version)), p.bold('exec zsh'))}`, '']
}

export function updatedLine(p: Paint, version: string, url: string): string {
  return updated(p.color ? p.bold(p.good(version)) : version, url)
}

export type Standing = 'unknown' | 'checking' | 'current' | 'newer' | 'failed'

export interface ReleaseLine {
  standing: Standing
  line: string
  notes?: string
}

export const STANDING_LINES: Record<Standing, string> = {
  unknown: 'v%1$s',
  checking: 'v%1$s',
  current: `${MARKS.ok} v%1$s`,
  newer: `${MARKS.update} v%2$s`,
  failed: `${MARKS.miss} v%1$s`,
}

export function standingLine(standing: Standing, running: string, latest = ''): string {
  return STANDING_LINES[standing].replace('%1$s', running).replace('%2$s', latest)
}
