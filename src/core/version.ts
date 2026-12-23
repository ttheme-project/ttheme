import pkg from '../../package.json' with { type: 'json' }

export type Channel = 'latest' | 'canary'

export const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-canary\.(\d+))?$/

export function channelOf(version: string): Channel {
  return VERSION.exec(version)?.[4] === undefined ? 'latest' : 'canary'
}

export const CHANNEL = channelOf(pkg.version)

export const REPOSITORY = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')

export function isNewer(latest: string, running: string): boolean {
  const a = VERSION.exec(latest)
  const b = VERSION.exec(running)

  if (!a || !b) {
    return false
  }

  const gap = [1, 2, 3].map((part) => Number(a[part]) - Number(b[part])).find((step) => step !== 0)

  if (gap !== undefined) {
    return gap > 0
  }

  if (a[4] === undefined || b[4] === undefined) {
    return a[4] === undefined && b[4] !== undefined
  }

  return Number(a[4]) > Number(b[4])
}
