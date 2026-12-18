function plural(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? '' : 's'}`
}

export function notAdded(): string {
  return 'Not added'
}

export function willAdd(): string {
  return 'Will add'
}

export function updateFailed(): string {
  return 'Update failed'
}

export function fetching(): string {
  return 'Fetching…'
}

export function updating(): string {
  return 'Updating…'
}

export function autoUpdateBadge(): string {
  return 'auto-update'
}

export function updateBadge(): string {
  return 'update'
}

export function matchCount(matching: number, total: number): string {
  return `${matching} of ${total} match`
}

export function availableCount(total: number): string {
  return `${total} available`
}

export function installedCount(n: number): string {
  return `${n} installed`
}

export function toInstallCount(n: number): string {
  return `${n} to install`
}

export function toRemoveCount(n: number): string {
  return `${n} to remove`
}

export function toUpdateCount(n: number): string {
  return `${n} to update`
}

export function marketplacesToRemove(n: number): string {
  return `${plural(n, 'marketplace')} to remove`
}

export function pickedCount(n: number): string {
  return `${n} picked`
}

export function searchPlaceholder(): string {
  return 'Search… a work or a marketplace'
}

export function filterPlaceholder(example: string | undefined): string {
  return `Search…${example ? ` e.g. ${example}` : ''}`
}

export function noMatch(typed: string): string {
  return `No palettes match '${typed}'`
}

export function heading(inSearch: boolean): string {
  return inSearch ? 'Search marketplace' : 'Browse'
}

export function addCard(): [label: string, note: string] {
  return ['Add marketplace', 'owner/repo or a folder']
}

export function searchCard(): [label: string, note: string] {
  return ['Search marketplace', 'find one on GitHub']
}

export function strayMarketplace(): string {
  return 'In no marketplace you added, but its installed palettes stay'
}

export function addBrief(): string {
  return 'enter adds a repository or a folder'
}

export function searchAbout(topic: string): string {
  return `Marketplaces people publish on GitHub, under the ${topic} topic`
}

export function searchOpens(): string {
  return 'enter opens the search'
}

export function searchBrief(): string {
  return 'enter searches the marketplaces on GitHub'
}

export function removeLead(id: string): string {
  return `Remove ${id}? Its installed palettes stay installed`
}

export function removeShort(id: string): string {
  return `Remove ${id}?`
}

export function leaveLead(count: number): string {
  return `Apply ${count} ${count === 1 ? 'change' : 'changes'} before you leave?`
}

export function leaveShort(count: number): string {
  return `Apply ${count}?`
}

export function tooSmall(need: number, minCols: number, cols: number, rows: number): [needs: string, cancel: string] {
  return [`Needs ${minCols}×${need}, now ${cols}×${rows}`, 'esc cancel']
}

export function kept(id: string): string {
  return `${id} kept`
}

export function nameClash(id: string, shown: string): string {
  return `${id} already names the marketplace at ${shown}`
}

export function failedWith(why: string): string {
  return `Update failed: ${why}`
}

export function autoUpdateState(on: boolean): string {
  return `Auto-update ${on ? 'on' : 'off'}`
}

export function autoUpdateWill(on: boolean): string {
  return `Auto-update turns ${on ? 'on' : 'off'}`
}

export function noPalettes(): string {
  return 'No palettes yet'
}

export function actionLabel(action: 'update' | 'auto' | 'remove', undoAdd: boolean): string {
  return action === 'update'
    ? 'Update now'
    : action === 'auto'
      ? 'Auto-update'
      : undoAdd
        ? 'Undo add'
        : 'Remove marketplace'
}

export function onOff(on: boolean): string {
  return on ? 'on' : 'off'
}

export function actionAbout(action: 'update' | 'auto' | 'remove', undoAdd: boolean, where: string): string {
  return action === 'update'
    ? `Fetch ${where} again now`
    : action === 'auto'
      ? 'Fetch it on its own once a day and say what changed'
      : undoAdd
        ? 'Drop it before it is added'
        : 'Take it off your list, its installed palettes stay'
}

export function actionVerb(action: 'update' | 'auto' | 'remove', turnsOff: boolean, undoAdd: boolean): string {
  return action === 'update'
    ? 'update'
    : action === 'auto'
      ? turnsOff
        ? 'turn off'
        : 'turn on'
      : undoAdd
        ? 'undo add'
        : 'remove'
}

export function contrast(passed: number, total: number): string {
  return `Contrast ${passed}/${total}`
}

export function contrastPasses(): string {
  return 'passes'
}

export function pictureCount(n: number): string {
  return plural(n, 'picture')
}

export function upstream(name: string): string {
  return `From ${name}`
}

export function paletteState(picked: boolean, installed: boolean): string {
  return picked && installed ? 'Installed' : picked ? 'Will install' : installed ? 'Will remove' : 'Not installed'
}

export function updateState(renewing: boolean): string {
  return renewing ? 'Will update' : 'Update ready'
}

export function defaultMark(): string {
  return 'Default'
}

export function typeSource(): string {
  return 'type a repository or a folder'
}

export function sourcePlaceholder(): string {
  return 'owner/repo or a folder'
}

export function fetchingFrom(where: string): string {
  return `Fetching ${where}…`
}

export function formHead(): [ask: string, examples: string] {
  return ['Enter marketplace source:', 'Examples:']
}

export function formExamples(): string[] {
  return ['owner/repo (GitHub)', 'owner/repo#v1 (a tag or branch)', '~/path/to/marketplace (a folder)']
}

export function reviewTitle(): string {
  return 'Review changes'
}

export function applyingTitle(): string {
  return 'Applying changes'
}

export function stoppedTitle(): string {
  return 'Stopped'
}

export function appliedTitle(): string {
  return 'Applied'
}

export function applyingNote(): string {
  return 'Keys wait until it ends'
}

export function working(): string {
  return 'Working…'
}

export function marketplacesHead(): string {
  return 'Marketplaces'
}

export function palettesHead(): string {
  return 'Palettes'
}

export function updatesOnItsOwn(): string {
  return 'updates on its own'
}

export function keepWorking(count: string): string {
  return `its ${count} installed keep working`
}

export function autoOnNow(on: boolean): string {
  return on ? 'updates on its own from now' : 'stops updating on its own'
}

export function addedSummary(n: number): string {
  return `${plural(n, 'marketplace')} added`
}

export function removedSummary(n: number): string {
  return `${n} removed`
}

export function updatedSummary(n: number): string {
  return `${n} updated`
}

export function leaveAnswers(): string[] {
  return ['Apply', 'Review', 'Discard', 'Stay']
}

export function removeAnswers(): string[] {
  return ['Remove', 'Keep']
}

export function chooseHint(): string {
  return 'choose'
}

export function changesTitle(): string {
  return ' Changes '
}
