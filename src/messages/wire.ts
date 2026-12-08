export function wireUnknown(name: string, wired: readonly string[]): string {
  return `no terminal ${name}, one of ${wired.join(', ')}`
}

export function wireAlready(terminal: string): string {
  return `${terminal} is already wired`
}

export function wireUnavailable(terminal: string): string {
  return `${terminal} cannot be wired on this system`
}

export function wireNeedsTerminal(): string {
  return 'wire asks before it edits your configs, so run it in a terminal'
}

export function wireBackup(uninstall: string): string {
  return `Each config is backed up once to <file>.ttheme.bak before the first edit, and \`${uninstall}\` takes it all out`
}

export function wireTitle(terminal: string): string {
  return `Wiring ${terminal}`
}

export function wireConfirm(terminal: string): string {
  return `Wire ${terminal} now?`
}

export { nothingChanged as wireCancelled } from './common.ts'

export function wireNextTitle(): string {
  return 'Next'
}

export function wireDone(terminal: string): string {
  return `Wired ${terminal}`
}
