export function openPage(): string {
  return 'Open the artwork page'
}

export function copyCredit(): string {
  return 'Copy the artist credit'
}

export function openLink(): string {
  return 'Open it in your browser'
}

export function openLinkMore(): string {
  return '↓ past Opacity reaches the post, source and artist links in the Source panel, ←→ choose one'
}

export function openPageMore(): string {
  return 'O opens the post page'
}

export function chooseTuning(): string {
  return 'Choose colors, size, position or opacity'
}

export function change(): string {
  return 'Change it'
}

export function choosePicture(): string {
  return 'Choose a picture'
}

export function changeBy10(): string {
  return 'Change it by 10'
}

export function placeIt(): string {
  return 'Place it in one of nine spots'
}

export function resetThis(): string {
  return 'Reset this one'
}

export function resetAll(): string {
  return 'Reset all three'
}

export function originalOrTinted(): string {
  return 'Original or tinted'
}

export function opacityMore(): string {
  return 'An opacity you changed keeps the same multiple of the default'
}

export function pictureInColorsMore(): string {
  return 'The picture installs in the colors shown'
}

export function cutOutOrBack(): string {
  return 'Cut the background out or put it back'
}

export function cutOutMore(): string {
  return 'On an opaque picture'
}

export function installIt(): string {
  return 'Install it'
}

export function tuningInstallsMore(): string {
  return 'The tuning installs with the picture'
}

export function installQueueMore(): string {
  return 'Pictures install one after another in the order you pick them and you can keep browsing, and after a picture fails to arrive, enter fetches it again'
}

export function backToPictures(): string {
  return 'Back to the pictures'
}

export function moveBetween(): string {
  return 'Move between pictures'
}

export function movePage(): string {
  return 'Move a page, or to either end'
}

export function tryItOn(): string {
  return 'Try it on'
}

export function unfoldSet(): string {
  return 'Unfold a set of ×N'
}

export function ownPicture(): string {
  return 'Try on a picture of your own'
}

export function ownPictureGridMore(): string {
  return 'From the clipboard, and dropping one on the window or pasting its link works too'
}

export function ownPictureTryMore(): string {
  return 'From the clipboard, or drop one on the window'
}

export function switchSite(): string {
  return 'Switch the site'
}

export function siteNames(sites: string): string {
  return `all, ${sites}`
}

export function searchTag(): string {
  return 'Search a tag, a post link or an id'
}

export function turnTag(): string {
  return 'Turn a tag on or off'
}

export function tagsRowMore(): string {
  return "The tags row holds the character's own tags, then danbooru's related characters"
}

export function cutoutsOrAll(): string {
  return 'Cutouts or every post'
}

export function openSettings(): string {
  return 'Open the settings'
}

function series(labels: readonly string[]): string {
  return [labels.slice(0, -1).join(', '), ...labels.slice(-1)].filter(Boolean).join(' and ')
}

export function settingsMore(labels: readonly string[]): string {
  return series(labels)
}

export function openAdvanced(): string {
  return 'Open the advanced filters'
}

export function advancedMore(labels: readonly string[]): string {
  return `${series(labels)}, and Advanced › in the settings opens them too`
}

export function backToPreview(): string {
  return 'Back to preview'
}

export function moveToTuning(): string {
  return 'Move to colors, size, position and opacity'
}

export function showDetails(): string {
  return 'Show the details'
}

export function detailsMore(): string {
  return 'Characters, works, tags, rating and file, under Post, Source and Artist'
}

export function switchSample(): string {
  return 'Switch the sample'
}

export function backToGrid(): string {
  return 'Back to the grid'
}

export function closeHelp(): string {
  return 'Close help'
}

export function legendLink(): string {
  return 'opens in a browser'
}

export function legendOwn(): string {
  return 'a picture of your own'
}

export function legendOnShow(): string {
  return 'the picture on show'
}

export function legendQueued(): string {
  return 'waiting to install'
}
