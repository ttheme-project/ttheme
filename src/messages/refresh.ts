export function textTooLarge(megabytes: number): string {
  return `its palette and work files are more than ${megabytes} MB`
}

export function archiveTooLarge(megabytes: number): string {
  return `the archive is more than ${megabytes} MB`
}

export function sourceMissing(source: string, ref: string | undefined): string {
  return `${source}${ref ? ` has no ${ref}` : ' is not there'}, is the repository public?`
}

export function builtinMissing(initCommand: string): string {
  return `the built-in palettes are not on this machine, \`${initCommand}\` puts them back`
}

export function answeredUnchanged(source: string): string {
  return `${source} answered as if nothing had changed`
}

export function sourceFailed(source: string, message: string): string {
  return `${source}: ${message}`
}

export function updatesNotice(names: readonly string[], key: string, mark: string): string {
  return `${names.join(', ')} ${names.length === 1 ? 'has an update' : 'have updates'}, ${key} on a palette marked ${mark} in Browse (\`ttheme\`) takes it`
}

export function worksList(): string {
  return 'the list of works'
}

export function checking(sources: readonly string[]): string {
  return `Checking ${sources.join(', ')} for updates`
}
