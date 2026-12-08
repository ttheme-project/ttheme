export function switchTo(tab: string): string {
  return `Switch to ${tab}`
}

export function closeHelp(): string {
  return 'Close help'
}

export function moveUpDown(): string {
  return 'Move up or down'
}

export function movePage(): string {
  return 'Move a page, or to either end'
}

export function filterList(): string {
  return 'Filter the list'
}

export function clearFilter(): string {
  return 'Clear the filter'
}

export function backToBrowse(): string {
  return 'Back to Browse'
}

export function findWork(): string {
  return 'Find a work or a marketplace'
}

export function findWorkMore(): string {
  return "Once you stop typing, the title is looked up in any language unless TTHEME_NAME_LOOKUP is off, and a palette's whole name finds its work too"
}

export function addOrUndo(): string {
  return 'Add it, or undo the add'
}

export function addOrUndoMore(): string {
  return 'An added marketplace is fetched at once and kept when you apply'
}

export function addAndGo(): string {
  return 'Add it and go to its card'
}

export function askOrMake(): string {
  return 'Ask for a palette or read how to make one'
}

export function askOrMakeMore(): string {
  return 'Request a character and Make one show when no marketplace has what you typed'
}

export function reloadList(): string {
  return 'Load the list again'
}

export function reloadListMore(): string {
  return 'The list is gathered from GitHub every half hour'
}

export function openOne(): string {
  return 'Open a marketplace or a work'
}

export function backToMarketplaces(): string {
  return 'Back to the marketplaces'
}

export function pickOrUnpick(): string {
  return 'Pick or unpick'
}

export function pickOrUnpickMore(): string {
  return 'Apply installs what is picked and removes what is not, and picking a work or a marketplace picks every palette in it'
}

export function takeUpdate(mark: string): string {
  return `Take an update (${mark})`
}

export function takeUpdateMore(mark: string): string {
  return `On a palette or a work marked ${mark}, the update is installed when you apply`
}

export function addOne(): string {
  return 'Add one from GitHub or a folder'
}

export function addOneMore(): string {
  return 'Type owner/repo, owner/repo#v1 for a tag or a branch, or the path of a folder'
}

export function findOne(): string {
  return 'Find one on GitHub'
}

export function marketplaceActions(): string {
  return 'Update, auto-update or remove it'
}

export function marketplaceActionsMore(): string {
  return 'A marketplace keeps its own actions under its palettes in the panel'
}

export function reviewAndApply(): string {
  return 'Review and apply'
}

export function leaveBrowse(): string {
  return 'Leave, asking first about changes not applied'
}

export function legendPicked(): string {
  return 'picked'
}

export function legendNotPicked(): string {
  return 'not picked'
}

export function legendWork(): string {
  return 'a work, closed or open'
}

export function legendUpdate(): string {
  return 'has an update'
}

export function legendAuto(): string {
  return 'updates on its own'
}

export function legendContrast(): string {
  return 'fails a contrast check'
}

export function legendStars(): string {
  return 'stars on GitHub'
}
