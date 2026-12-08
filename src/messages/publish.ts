export function commandFailed(command: string, subcommand: string | undefined, why: string): string {
  return `${command} ${subcommand} failed, ${why}`
}

export function needsGit(): string {
  return 'sharing a marketplace needs git'
}

export function needsGh(): string {
  return 'sharing a marketplace needs the GitHub CLI, install gh and run `gh auth login`'
}

export function ghLoggedOut(): string {
  return 'gh is not logged in to GitHub, run `gh auth login` first'
}
