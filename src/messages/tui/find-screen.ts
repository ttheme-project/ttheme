export function noPreview(): string {
  return 'No preview'
}

export function tooSmall(minCols: number, minRows: number, cols: number, rows: number): string {
  return `Needs ${minCols}×${minRows}, now ${cols}×${rows}`
}

export function tipLead(): string {
  return 'Tip  '
}

export function tip(key: string): string {
  switch (key) {
    case 'space':
      return 'unfolds a set of ×N'
    case 'o':
      return 'opens the artwork page in a browser'
    case 'c':
      return 'switches between cutouts and every post'
    case 'a':
      return 'opens the advanced filters'
    case '1-9':
      return 'turn a tag of the tags row on or off'
    default:
      return 'tries on a picture from the clipboard'
  }
}

export function queryKeys(suggesting: boolean): string {
  return suggesting ? '↑↓ pick  enter searches' : 'enter searches'
}

export function queryAsk(): string {
  return 'A tag, a post URL or an id, or drop a picture or ctrl+v'
}

export function noTagYet(): string {
  return 'Nothing yet, / searches and ctrl+v pastes a picture'
}

export function stateSolo(): string {
  return 'solo'
}

export function stateAllows(blocks: string): string {
  return `allows ${blocks}`
}

export function stateMinSize(px: number): string {
  return `≥${px}px`
}

export function stateMinScore(score: number): string {
  return `score≥${score}`
}

export function statePng(): string {
  return 'png'
}

export function stateHides(kinds: string): string {
  return `hides ${kinds}`
}

export function stateAllSkips(sites: string): string {
  return `all skips ${sites}`
}

export function ofTotal(total: number): string {
  return ` of ${total}`
}

export function cutOut(): string {
  return 'Cut out'
}

export function percentTransparent(clear: number): string {
  return `${clear}% transparent`
}

export function opaque(): string {
  return 'Opaque'
}

export function opaqueCutsWithX(): string {
  return 'Opaque, x cuts it out'
}

export function noCutOut(): string {
  return 'no cut-out'
}

export function originalColors(): string {
  return 'original colors'
}

export function anySite(): string {
  return 'any site'
}

export function queuedCount(n: number): string {
  return `${n} queued`
}

export function installing(): string {
  return 'Installing'
}

export function queued(): string {
  return 'Queued'
}

export function failedRetry(reason: string, enter: string): string {
  return `${reason}, ${enter} tries again`
}

export function slowDown(site: string): string {
  return `${site} asked to slow down`
}

export function waitSeconds(seconds: number): string {
  return `${seconds}s`
}

export function fetching(name: string): string {
  return `Fetching ${name}`
}

export function cuttingOut(name: string): string {
  return `Cutting out ${name}`
}

export function preparing(name: string): string {
  return `Preparing ${name}`
}

export function installingTo(palette: string, name: string): string {
  return `Installing ${palette} ← ${name}`
}

export function closesWhenDone(): string {
  return 'closes when done'
}

export function ranking(): string {
  return 'Ranking previews by palette colors'
}

export function checkingPng(): string {
  return 'Checking PNG headers'
}

export function loadingPreviews(): string {
  return 'Loading previews'
}

export function fetchingPosts(): string {
  return 'Fetching posts'
}

export function loadingThumbnails(): string {
  return 'Loading thumbnails'
}

export function noCutouts(tag: string, where: string, tab: string, next: string): string {
  return `No transparent cutouts of ${tag} on ${where}, c searches every post, ${tab} tries ${next}`
}

export function noPosts(tag: string, where: string, tab: string, next: string): string {
  return `No posts of ${tag} on ${where}, ${tab} tries ${next}`
}

export function pageAbout(advanced: boolean, names: string): string {
  return `${advanced ? 'Back to' : 'More filters:'} ${names} (enter opens the page, or a from any row)`
}

export function defaultAll(): string {
  return 'Default all'
}

export function defaultValue(value: string): string {
  return `Default ${value}`
}

export function counting(tag: string): string {
  return `${tag}: counting…`
}

export function siteCount(site: string, count: string): string {
  return `${site} ${count}`
}

export function noCount(): string {
  return 'no count'
}

export function counts(tag: string, each: string): string {
  return `${tag}: ${each}`
}
