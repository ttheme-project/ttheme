import { row } from './row.ts'

export type Tuning = 'none' | 'several' | { as: string; from: string }

export { nothingChanged } from './common.ts'

export function listed(names: readonly string[]): string {
  return names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
}

export function tonePrompt(single: string | undefined, names: readonly string[]): string {
  return single ? `Share ${single} as…` : `${listed(names)} carry your tuning, share them as…`
}

export function tuningLabel(): string {
  return 'Your tuning'
}

export function tuningHint(tunedName: string | undefined): string {
  return `named ${tunedName ?? '<palette>-tuned'}`
}

export function originalLabel(single: boolean): string {
  return single ? 'The original' : 'The originals'
}

export function qrTooLong(shorter: boolean): string {
  return `The link is too long for a QR code${shorter ? shorterTail() : ''}`
}

export function qrTooBig(need: string, have: string, shorter: boolean): string {
  return `The QR code needs ${need} cells and this window has ${have}, zoom out and share again${shorter ? shorterTail() : ''}`
}

function shorterTail(): string {
  return ', or share them as a marketplace, whose link stays short'
}

export function copyKeys(): string {
  return 'c copy link   enter close'
}

export function copied(): string {
  return 'Copied the link'
}

export function copiedHow(how: 'tmux' | 'sent'): string {
  return how === 'tmux'
    ? "Copied to tmux's buffer (prefix ] pastes it), select the link if pasting fails"
    : "Sent to your terminal's clipboard, select the link if pasting fails"
}

export function tooLongName(name: string, problem: string): string {
  return `${name} ${problem}, share the original or tune a palette with a shorter name`
}

export function cannotShareTuned(name: string, reason: string): string {
  return `${name} cannot be shared with your tuning (${reason}), share the original`
}

export function linkNote(scanned: boolean, count: number, first: string | undefined, tuning: Tuning): string {
  const many = count > 1

  const tail =
    tuning === 'none'
      ? ''
      : tuning === 'several'
        ? "\nThe ones you tuned travel as <palette>-tuned, `ttheme add` puts them in the receiver's own marketplace"
        : `\nIt carries your tuning as ${tuning.as}, made from ${tuning.from}, \`ttheme add\` puts it in the receiver's own marketplace`

  return `Anyone can open the link${scanned ? ' or scan the code' : ''} to see ${many ? `these ${count} palettes` : (first ?? '')}, and \`ttheme add <link>\` installs ${many ? 'them' : 'it'}${tail}`
}

export function howPrompt(): string {
  return 'Share how?'
}

export function linkLabel(): string {
  return 'A link'
}

export function linkHint(): string {
  return 'the palettes travel inside it, and `ttheme add <link>` installs them'
}

export function marketplaceLabel(): string {
  return 'A marketplace on GitHub'
}

export function marketplaceHint(): string {
  return 'a repository anyone adds with `ttheme marketplace add`, updated each time you share it'
}

export function whichMarketplace(): string {
  return 'Which marketplace?'
}

export function notOnGithub(shown: string): string {
  return `${shown}, not on GitHub yet`
}

export function newMarketplace(): string {
  return 'A new marketplace'
}

export function alreadyHas(id: string, slug: string): string {
  return `${id} already has ${slug}`
}

export function replaceLabel(slug: string): string {
  return `Replace ${slug}`
}

export function renameLabel(): string {
  return 'Give this copy another name'
}

export function skipLabel(): string {
  return 'Leave it out'
}

export function nameCopy(slug: string): string {
  return `Name the copy of ${slug}`
}

export function repoPrompt(owner: string): string {
  return `Repository name at github.com/${owner}/…`
}

export function repoRule(): string {
  return 'takes letters, digits, hyphens, dots and underscores, 100 at most'
}

export function lookingFor(repo: string): string {
  return `Looking for ${repo} on GitHub`
}

export function repoTaken(url: string): string {
  return `${url} already exists, pick another name`
}

export function descriptionPrompt(): string {
  return 'Description, one line Browse and the site show, optional'
}

export function descriptionPlaceholder(): string {
  return 'Leave it empty for none'
}

export function descriptionRule(): string {
  return 'one line of text, 200 characters at most'
}

export function notGithub(shown: string): string {
  return `${shown} pushes to a remote that is not on GitHub, sharing needs GitHub`
}

export function whoCanSee(): string {
  return 'Who can see it?'
}

export function anyoneLabel(): string {
  return 'Anyone'
}

export function anyoneHint(): string {
  return "anyone can add it, and Browse's search lists it"
}

export function onlyYouLabel(): string {
  return 'Only you'
}

export function onlyYouHint(): string {
  return 'a private repository nobody else can add'
}

export function noGitCopy(slugs: string): string {
  return `git has no copy of ${slugs}`
}

export function changedSince(slugs: string, one: boolean): string {
  return `the ${one ? 'set file' : 'set files'} holding ${slugs} changed since ${one ? 'it was' : 'they were'} last committed`
}

export function repositoryRow(url: string, open: boolean, fresh: boolean): string {
  return row('Repository', `${url}  ${open ? 'public' : 'private'}${fresh ? '  new' : ''}`)
}

export function descriptionRow(description: string | undefined): string {
  return row('Description', description ?? 'none')
}

export function searchRow(): string {
  return row('Search', "Browse's search lists it (topic ttheme-marketplace)")
}

export function addRow(names: readonly string[]): string {
  return row('Add', names.join(', '))
}

export function updateRow(names: readonly string[]): string {
  return row('Update', names.join(', '))
}

export function replaceRow(names: readonly string[]): string {
  return row('Replace', names.join(', '))
}

export function proposeRow(works: readonly string[]): string {
  return row('Propose', `${works.join(', ')}  what the commons lacks of them, in works/`)
}

export function removeRow(slugs: readonly string[], dir: string, lost: readonly string[]): string {
  return row('Remove', `${slugs.join(', ')}  deleted from ${dir}${lost.map((l) => `, and ${l}`).join('')}`)
}

export function noteTitle(id: string): string {
  return `Share ${id}`
}

export function pushPrompt(remote: boolean): string {
  return remote ? 'Push to GitHub?' : 'Create it on GitHub?'
}

export function pushing(repo: string): string {
  return `Pushing ${repo}`
}

export function shared(id: string, url: string): string {
  return row('Shared', `${id}  ${url}`)
}

export function marketplaceNote(scanned: boolean, repo: string, open: boolean): string {
  return `Anyone can open the link${scanned ? ' or scan the code' : ''}, and \`ttheme marketplace add ${repo}\` adds it${open ? "\nBrowse's search lists it within the hour" : '\nIt is private, so only you can add it'}`
}
