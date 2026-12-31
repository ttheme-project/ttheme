import { row } from './row.ts'

export function terminalInHost(terminal: string, version: string | undefined, host: string): string {
  return `${terminal}${version ? ` ${version}` : ''} in ${host}`
}

export function terminalVersioned(terminal: string, version: string | undefined): string {
  return `${terminal} ${version ?? '(version unknown)'}`
}

export function terminalOutdated(line: string, least: string): string {
  return `${line}, older than the ${least} ttheme supports`
}

export function unknownTerminal(program: string | undefined): string {
  return `unknown${program ? ` (TERM_PROGRAM=${program})` : ''}`
}

export function editorTerminal(editor: string | undefined): string {
  return `editor (${editor})`
}

export function terminalLine(name: string, tmux: { version: string | undefined } | undefined, ssh: boolean): string {
  return [name, tmux ? `tmux ${tmux.version ?? 'yes'}` : 'tmux no', ssh ? 'ssh yes' : 'ssh no'].join('  ')
}

export function macosLine(version: string | undefined, darwin: string, cpu: string): string {
  return `macOS ${version ?? `(Darwin ${darwin})`}  ${cpu}`
}

export function linuxLine(name: string | undefined, kernel: string, cpu: string): string {
  return `${name ?? 'Linux'}  linux ${kernel}  ${cpu}`
}

export function otherSystemLine(name: string, release: string, cpu: string): string {
  return `${name} ${release}  ${cpu}`
}

export function zshLine(version: string): string {
  return `zsh ${version}`
}

export function bashLine(version: string): string {
  return `bash ${version}`
}

export function unknownShell(): string {
  return 'unknown'
}

export function noneWired(): string {
  return 'none'
}

export function wiredUnreadable(): string {
  return 'installed.json missing or unreadable'
}

export function missingSetting(setting: string, site: string): string {
  return `${setting} (${site})`
}

export function settingSecret(name: string): string {
  return `${name}=set`
}

export function settingValue(name: string, value: string): string {
  return `${name}=${value}`
}

export function infoRow(label: string, value: string): string {
  return row(label, value)
}
