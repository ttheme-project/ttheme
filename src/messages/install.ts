import { row } from './row.ts'

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many
}

export function needsTerminal(): string {
  return 'init asks before it edits your configs: run it in a terminal, or pass `--yes` to accept the defaults'
}

export function missingBin(file: string): string {
  return `bin/${file} is missing: run \`mise run bin:build\` first`
}

export function missingDist(): string {
  return 'this package is missing dist/: reinstall ttheme'
}

export function needsZsh(): string {
  return 'ttheme runs its tab layer in zsh, even for bash and fish, so install zsh first'
}

export function needsNode(least: number): string {
  return `ttheme runs on Node.js ${least} or newer, even through bunx, so install Node.js first`
}

export function oldNode(least: number, found: string): string {
  return `ttheme runs on Node.js ${least} or newer, not ${found}, so update Node.js first`
}

export function noTerminal(names: string): string {
  return `no supported terminal detected, run this inside ${names}`
}

export function worksNotLoaded(): string {
  return 'The list of works did not load: palettes are listed without their works until `ttheme update`'
}

export function gaps(missing: readonly string[]): string {
  return `init left gaps:\n${missing.join('\n')}`
}

export function settingUp(version: string): string {
  return `Setting up ttheme ${version}`
}

export { nothingChanged } from './common.ts'

export function wireWhich(own: string | undefined): string {
  return own
    ? `Wire which terminals?\n${own} keeps its theme in its own settings, so its tabs change without wiring it`
    : 'Wire which terminals?'
}

export function detectedHint(): string {
  return 'detected'
}

export function addSkill(skill: string): string {
  return `Add the ${skill} skill for your coding agents?\nAsk one to make a palette for a character and it measures the colors on the character's art`
}

export function modeQuestion(offered: readonly string[], key: string): string {
  const modes = offered.includes('auto') ? 'auto, light or dark' : 'light or dark'
  const picks = offered.map((mode) => `\`ttheme ${mode}\``).join(', ')

  return `Show the palettes in ${modes} mode?\nEvery palette comes in both: ${picks} or ${key} in \`ttheme\` switches it later`
}

export function modeHint(mode: 'auto' | 'light' | 'dark'): string {
  switch (mode) {
    case 'auto':
      return "the system's, followed as it changes"
    case 'light':
      return 'dark text on a light background'
    case 'dark':
      return 'light text on a dark background'
  }
}

export function summaryOf(terminals: readonly string[], palettes: number, startup: string | undefined): string {
  return [
    terminals.length > 0 ? terminals.join(', ') : 'no terminal wired',
    `${palettes} ${plural(palettes, 'palette', 'palettes')}`,
    startup ? `default ${startup}` : 'no default (ttheme is off)',
  ].join('  ')
}

export function keepQuestion(from: string | undefined, version: string, summary: string): string {
  return `ttheme${from ? ` ${from}` : ''} is installed\n${summary}\n${from === version ? 'Reinstall' : 'Update to'} ${version} and keep all of it?`
}

export function keepYes(): string {
  return 'Yes'
}

export function keepNo(): string {
  return 'No, set it up again'
}

export function defaultQuestion(choose: boolean, first: string | undefined): string {
  return choose ? 'Pick a default palette in ttheme once installed?' : `Use ${first} in every tab?`
}

export function applyQuestion(): string {
  return 'Apply these changes?'
}

export function aboutSource(): string {
  return 'source ttheme.zsh'
}

export function aboutCommand(): string {
  return 'the ttheme command, run through zsh'
}

export function planTitle(terminals: readonly string[]): string {
  return terminals.length > 0 ? `Wiring ${terminals.join(', ')}` : 'Wiring no terminal'
}

export function planInstall(palettes: number, shelves: string): string {
  return `Install ${palettes} ${plural(palettes, 'palette', 'palettes')}, ${shelves}`
}

export function planMode(mode: string): string {
  return mode === 'auto'
    ? 'Show every palette in the mode the system is in, following it as it changes'
    : `Show every palette in its ${mode} mode`
}

export function planCopy(files: number, dir: string): string {
  return `Copy ${files} ${plural(files, 'file', 'files')} under ${dir}`
}

export function planWrite(file: string): string {
  return `Write ${file}`
}

export { editBlock as planEdit, writeFile as planWriteAbout } from './terminals.ts'

export function planUnwireEdit(file: string, terminal: string): string {
  return `Take ttheme out of ${file} (${terminal} is no longer wired)`
}

export function planUnwireDelete(files: number, terminal: string): string {
  return `Delete ${files} ${plural(files, 'file', 'files')} ttheme wrote for ${terminal}`
}

export function tabsOnly(own: string): string {
  return `Leave ${own}'s settings alone: its tabs change through the shell, and new tabs open in its own theme`
}

export function planSkill(skill: string, paths: readonly string[]): string {
  return `Add the ${skill} skill to ${paths.join(', ')}`
}

export function planSkillDelete(path: string, skill: string): string {
  return `Delete ${path}, the ${skill} skill ttheme added`
}

export function planBackup(command: string): string {
  return `Each config is backed up once to <file>.ttheme.bak before the first edit; \`${command}\` takes it all out`
}

export function planDefault(wear: boolean, choose: boolean, first: string | undefined): string {
  if (!wear) {
    return 'Leave the terminal colors as they are; `ttheme on` uses a palette later'
  }

  return choose
    ? `Open ttheme to pick the default; every tab uses ${first} until then`
    : `Use ${first} in every tab, this one now`
}

export function planProfile(profile: string, terminal: string): string {
  return `Make "${profile}" the ${terminal} default profile`
}

export function fishOwn(file: string): string {
  return `${file} is a function of your own, so ttheme left it and fish has no ttheme command`
}

export function otherShells(shells: readonly string[]): string {
  return `${shells.join(' and ')} run ttheme through zsh, so a pin taking effect on cd, the picture following the tab in front and the palette coming back after a program resets the colors stay with zsh tabs`
}

export function droppedPalettes(gone: readonly string[]): string {
  return `Dropped ${gone.join(', ')} (no longer in any marketplace)`
}

export function skillNotWritten(skill: string, where: string, command: string): string {
  return `Could not write the ${skill} skill to ${where}: run \`${command}\` in your own terminal to add it`
}

export function installedTitle(palettes: number): string {
  return `Installed ${palettes} ${plural(palettes, 'palette', 'palettes')}`
}

export function shelfLine(shelves: string, palettes: number): string {
  return `${shelves} (${palettes})`
}

export function defaultNone(): string {
  return row('Default', 'None (new tabs keep the terminal colors)')
}

export function turnOn(palette: string | undefined): string {
  return row('Turn on', `\`ttheme on\` uses ${palette}`)
}

export function defaultIs(palette: string, painted: boolean): string {
  return row('Default', `${palette}${painted ? ' (this tab shows it already)' : ''}`)
}

export function changeDefault(): string {
  return row('Change it', '`ttheme`, enter on a palette, then default')
}

export function nextTitle(): string {
  return 'Next'
}

export function reopenRow(command: string): string {
  return row(command, 'Add the ttheme command to this tab')
}

export function agentRow(skill: string): string {
  return row('Skill', `Ask your coding agent to make a ttheme palette for a character: the ${skill} skill knows how`)
}

export function done(): string {
  return 'Done'
}

export function upgradedRow(command: string): string {
  return row(command, 'Switches an open tab to the new version (new tabs already use it)')
}

export function upgradedTitle(version: string, summary: string): string {
  return `Updated to ${version}, kept ${summary}`
}

export function placedFiles(files: number): string {
  return `Placed ${files} ${plural(files, 'file', 'files')}`
}

export function settingsRow(file: string): string {
  return row('Settings', `${file}, edit later with \`ttheme config\``)
}

export function wiredFile(file: string): string {
  return `Wired ${file}`
}

export function noPalettesYet(command: string): string {
  return `No palettes yet: open a new shell (\`${command}\`), then pick them from your marketplaces in \`ttheme\``
}

export function cardCommand(): string {
  return 'git status'
}

export function cardBranch(): string {
  return 'main'
}

export function cardChanges(): string {
  return '3 files'
}
