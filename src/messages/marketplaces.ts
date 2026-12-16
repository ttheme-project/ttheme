import { counted } from '../core/text.ts'
import { row } from './row.ts'

export function notHandle(owner: string): string {
  return `--owner ${owner} is not a GitHub handle`
}

export function handleNeeded(): string {
  return 'your palettes are named after your GitHub handle, log in with `gh auth login`, pass --owner <handle>, or run this in a terminal'
}

export function handlePrompt(): string {
  return 'Your GitHub handle, your palettes are named <handle>@<marketplace>/<palette>'
}

export function handleInvalid(): string {
  return 'that is not a GitHub handle'
}

export function noHandle(): string {
  return 'no handle given'
}

export function authorNamed(author: string): string {
  return `Your palettes are named ${author}@<marketplace>/<palette>`
}

export function nameTaken(name: string, shown: string): string {
  return `${name} already names the marketplace at ${shown}, run \`ttheme marketplace remove ${name}\` first`
}

export function autoPrompt(id: string): string {
  return `Update ${id} on its own when its author changes it? ttheme checks once a day, when you run it`
}

export function noAnswer(): string {
  return 'no answer given, nothing was added'
}

export function fetching(shown: string): string {
  return `Fetching ${shown}`
}

export function alreadyAdded(shown: string): string {
  return `${shown} is already added`
}

export function moved(id: string, ref: string | undefined, shown: string, count: number): string {
  return row('Moved', `${id} to ${ref ?? 'its default branch'}  ${shown}, ${counted(count)}`)
}

export function addedLocal(id: string, shown: string, count: number): string {
  return row('Added', `${id}  ${shown}, ${counted(count)}, always up to date`)
}

export function added(id: string, shown: string, count: number, auto: boolean): string {
  return row('Added', `${id}  ${shown}, ${counted(count)}${auto ? ', updating on its own' : ''}`)
}

export function removed(id: string, shown: string): string {
  return row('Removed', `${id}  ${shown}`)
}

export function pickLocal(): string {
  return '\nThe Browse tab of `ttheme` picks them, `ttheme share` puts the folder on GitHub, where `ttheme marketplace add <owner>/<repo>` adds it anywhere'
}

export function pickRemote(id: string): string {
  return `\nThe Browse tab of \`ttheme\` picks them, or \`ttheme add ${id}/<palette>\``
}

export function keptNote(kept: readonly string[]): string {
  const one = kept.length === 1

  return `${counted(kept.length)} installed from it keep${one ? 's' : ''} working (${kept.join(', ')}), the Browse tab of \`ttheme\` drops ${one ? 'it' : 'them'}`
}

export function noMarketplace(name: string): string {
  return `no marketplace named ${name}, the Browse tab of \`ttheme\` lists them`
}

export function alwaysUpToDate(): string {
  return 'always up to date'
}

export function updateFailed(ago: string): string {
  return `update failed ${ago}`
}

export function neverUpdated(): string {
  return 'never updated'
}

export function updated(ago: string): string {
  return `updated ${ago}`
}

export function noOwnMarketplace(): string {
  return 'you have no marketplace of your own yet, `ttheme marketplace init <name>` makes one'
}

export function namePrompt(): string {
  return "Your marketplace's name, its palettes are <you>@<name>/<palette>"
}

export function noMarketplaceName(): string {
  return 'no marketplace name given'
}

export function notLocal(into: string): string {
  return `${into} is not one of your local marketplaces, \`ttheme marketplace init ${into}\` makes it one`
}

export function severalLocal(count: number, names: readonly string[]): string {
  return `you have ${count} local marketplaces, --in names one: ${names.join(', ')}`
}

export function badMarketplaceName(name: string, problem: string): string {
  return `the marketplace name ${name} ${problem}`
}

export function notEmpty(dir: string): string {
  return `${dir} is not empty, pick a new folder for the marketplace`
}

export function madeLocal(fresh: boolean, id: string, shown: string): string {
  return row(fresh ? 'Made' : 'Added', `your marketplace ${id}  ${shown}`)
}

export function initHint(): string {
  return '\n`ttheme new <palette> --from <palette>` puts palettes in it, `ttheme share` puts it on GitHub, where others add it'
}

export function at(where: string, text: string): string {
  return `${where}: ${text}`
}

export function unknownKey(where: string, key: string): string {
  return `${where}: unknown key ${key}, ttheme ignores it`
}

export function foldedSet(where: string, dir: string): string {
  return `${where}: ttheme reads ${dir}/ alone, not the folders in it, move it up`
}

export function notFolder(dir: string, kind: 'set' | 'work'): string {
  return `${dir}: is a file, ttheme reads the ${kind} files in a folder of that name`
}

export function unknownSubject(file: string, subject: string, propose: string): string {
  return `${file}: ${subject} is in neither the list of works nor works/, propose it in ${propose}`
}

export function worksNotLoaded(): string {
  return 'the list of works did not load, subjects were not checked against it'
}

export function commonsHoldsWork(file: string, id: string): string {
  return `${file}: the commons holds ${id} and each character it lists, ttheme reads nothing from it`
}

export function commonsHoldsCharacter(file: string, id: string): string {
  return `${file}: the commons holds ${id}, its entry there wins`
}

export function tagTaken(file: string, id: string, tag: string, owner: string): string {
  return `${file}: ${id} is ${tag} on danbooru, which is ${owner} already, name ${owner} instead`
}

export function alsoNotWork(file: string, subject: string, other: string): string {
  return `${file}: ${subject} lists ${other} in also, which is not another work`
}

export function noDescription(file: string): string {
  return `${file}: no description, Browse and the marketplace page show one`
}

export function ownerTable(): string {
  return 'the owner table'
}

export function noMarketplaceFile(shown: string, file: string): string {
  return `${shown} has no ${file}, \`ttheme marketplace init ${shown}\` makes one`
}

export function checkedEntry(shown: string, failing: readonly string[]): string {
  return `  ${shown}${failing.length > 0 ? `\n${failing.join('\n')}` : '  passes every contrast check'}`
}

function tally(n: number, what: string): string {
  return `${n} ${what}${n === 1 ? '' : 's'}`
}

export function checkSummary(id: string, palettes: number, works: number, errors: number, warnings: number): string {
  return `\n${id}  ${counted(palettes)}${works > 0 ? `  ${tally(works, 'work')} proposed` : ''}  ${tally(errors, 'error')}  ${tally(warnings, 'warning')}`
}

export function unknownAction(action: string, actions: readonly string[]): string {
  return `unknown marketplace action ${action}, one of ${actions.join(', ')}`
}

export function addNeedsArg(): string {
  return 'marketplace add takes a repository or a folder, like `ttheme marketplace add alice/ttheme-dust`'
}

export function removeNeedsArg(): string {
  return 'marketplace remove takes a marketplace name, like `ttheme marketplace remove alice@pastel`'
}

export function noneToUpdate(): string {
  return 'No marketplaces to update, `ttheme marketplace add <owner>/<repo>` adds one'
}

export function keptCopy(failure: string): string {
  return `${failure}, kept the copy from the last update`
}

export function worksKept(reason: string): string {
  return `  the list of works: ${reason}, kept the copy from the last update`
}

export function schemesKept(reason: string): string {
  return `  the base schemes: ${reason}, kept the copy from the last update`
}

export function updating(names: readonly string[], done: number, total: number): string {
  return `Updating ${names.join(', ')}${total > 1 ? `  ${done}/${total}` : ''}`
}
