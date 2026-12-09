export function updating(from: string, to: string): string {
  return `Updating ttheme ${from} → ${to}`
}

export function cannotRunTool(tool: string): string {
  return `cannot run ${tool}`
}

export function toolSilent(tool: string, seconds: number): string {
  return `${tool} did not answer within ${seconds} s`
}

export function registryFailed(tool: string, reason: string | undefined): string {
  return `${tool} could not ask its registry (${reason ?? 'it gave no reason'})`
}

export function noVersion(): string {
  return 'the npm registry named no version'
}

export function cannotRunRunner(runner: string, reason: string, again: string, toolName: string): string {
  return `cannot run ${runner} (${reason}): run \`${again}\` to update ttheme once ${toolName} is there`
}

export function stoppedStill(runner: string, status: number | null, version: string): string {
  return `${runner} stopped with status ${status}: ttheme ${version} is still installed`
}

export function stoppedLeft(
  runner: string,
  status: number | null,
  cli: string,
  now: string | undefined,
  again: string,
): string {
  return `${runner} stopped with status ${status} and left ${cli} at ${now || 'a version that does not read'}: run \`${again}\` to finish the update`
}

export function wrongVersion(cli: string, now: string | undefined, latest: string, again: string): string {
  return `${cli} is ${now || 'unreadable'} after the update, not ${latest}: run \`${again}\` to try again`
}

export function updatedNote(version: string): string {
  return `ttheme ${version} is updated`
}

export function upToDate(version: string): string {
  return `ttheme ${version} is up to date`
}

export function checkFailed(version: string, reason: string): string {
  return `ttheme ${version} could not check for a newer one: ${reason}`
}

export function noProvenance(version: string, latest: string): string {
  return `ttheme ${version}: ${latest} names no provenance, so ttheme does not install it`
}

export function outdated(latest: string, running: string, command: string): string {
  return `ttheme ${latest} is out, you have ${running}: ${command} updates it`
}

export function outdatedBadge(): string {
  return 'UPDATE'
}

export function outdatedHead(latest: string, running: string): string {
  return `ttheme ${latest} is out, you have ${running}`
}

export function keptOnUpdate(): string {
  return 'keeps your palettes, pins and settings'
}

export function installed(version: string, reopen: string): string {
  return `ttheme ${version} is installed: new tabs run it, and ${reopen} runs it here`
}

export function updated(version: string, url: string): string {
  return `Updated to ${version}  ${url}`
}
