function plural(n: number, one: string): string {
  return `${n} ${one}${n === 1 ? '' : 's'}`
}

export function workCount(n: number): string {
  return plural(n, 'work')
}

export function marketplaceCount(n: number): string {
  return plural(n, 'marketplace')
}

export function loading(): string {
  return 'Loading…'
}

export function lookingUpNames(): string {
  return 'Looking up names…'
}

export function foundCount(n: number): string {
  return `${n} found`
}

export function onGitHub(): string {
  return 'on GitHub'
}

export function back(): string {
  return 'Back'
}

export function backLabel(): string {
  return '← Back'
}

export function backAbout(): string {
  return 'Back to your marketplaces'
}

export function backBrief(): string {
  return 'enter goes back'
}

export function requestCard(): [label: string, note: string] {
  return ['Request a character', 'ask for one on GitHub']
}

export function requestAbout(asked: string): string {
  return `Asks for a built-in palette of ${asked} on GitHub, in a form your browser opens`
}

export function requestHint(): string {
  return 'enter opens the form'
}

export function makeCard(): [label: string, note: string] {
  return ['Make one', 'make it and publish it yourself']
}

export function makeAbout(): string {
  return 'How to make a palette from official art and publish it in a marketplace of your own'
}

export function makeHint(): string {
  return 'enter opens the guide'
}

export function added(): string {
  return 'Added'
}

export function goesToIt(): string {
  return 'enter goes to it'
}

export function addsIt(): string {
  return 'space adds it, enter adds it and goes back'
}

export function updatedOn(when: string): string {
  return `updated ${when}`
}

export function marketplacesTitle(): string {
  return 'Marketplaces'
}

export function noneListed(): string {
  return 'Not listed yet? + Add marketplace adds one by its owner/repo'
}

export type ListState = 'loading' | 'failed' | 'unloaded' | 'looking' | 'nomatch' | 'empty'

export function listState(state: ListState, query: string): [text: string, note: string] {
  switch (state) {
    case 'loading':
      return ['Loading the marketplace list…', '']
    case 'failed':
      return ['The marketplace list did not load', 'space retries']
    case 'unloaded':
      return ['Load the marketplace list', 'space loads it']
    case 'looking':
      return [`Looking up '${query}'…`, '']
    case 'nomatch':
      return [`No marketplaces match '${query}'`, '']
    case 'empty':
      return ['No marketplaces yet', '']
  }
}
