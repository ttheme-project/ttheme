export function uninstallRemoved(file: string): string {
  return `Removed ${file}, ttheme had created it`
}

export function uninstallTookOut(file: string): string {
  return `Took ttheme out of ${file}`
}

export function uninstallKeptBackup(file: string): string {
  return `Took ttheme out of ${file}, kept ${file}.ttheme.bak since the file changed after ttheme's first edit`
}

export function uninstallProfileBack(terminal: string): string {
  return `Gave ${terminal} its own default profile back, it takes it at its next restart`
}

export function uninstallDeleted(count: number): string {
  return `Deleted ${count} files and folders ttheme wrote`
}

export function uninstallNothing(): string {
  return 'Nothing of ttheme is installed'
}

export function uninstallNeedsTerminal(): string {
  return 'uninstall asks before it deletes anything, so run it in a terminal or pass `--yes`'
}

export function uninstallIntro(): string {
  return 'ttheme uninstall'
}

export function uninstallTitle(): string {
  return 'Uninstall'
}

export function uninstallTakeOut(file: string): string {
  return `Take ttheme out of ${file}`
}

export function uninstallDeleteConfig(path: string, pictures: boolean, marketplaces: string | undefined): string {
  return `Delete ${path}, with its settings, pins${pictures ? ', every installed picture' : ''}${marketplaces === undefined ? '' : `, and your marketplaces under ${marketplaces} (push them to GitHub first to keep them)`}`
}

export function uninstallDeleteData(path: string): string {
  return `Delete ${path}, with every installed picture`
}

export function uninstallDelete(path: string): string {
  return `Delete ${path}`
}

export function uninstallConfirm(): string {
  return 'Remove ttheme?'
}

export { nothingChanged as uninstallCancelled } from './common.ts'

export function uninstallRestart(): string {
  return 'Open tabs keep their colors until they close, so restart your terminal to drop ttheme everywhere'
}
