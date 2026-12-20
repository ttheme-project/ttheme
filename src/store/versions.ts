import { existsSync, mkdirSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync } from 'node:fs'
import { basename, join } from 'node:path'
import { VERSION } from '../core/version.ts'
import { type DataHome, ttData } from './paths.ts'

const HOUR = 60 * 60 * 1000

export function versionsDir(dataHome: DataHome): string {
  return join(ttData(dataHome), 'versions')
}

export function currentDir(dataHome: DataHome): string {
  return join(ttData(dataHome), 'current')
}

export function currentVersion(dataHome: DataHome): string | undefined {
  try {
    const version = basename(realpathSync(currentDir(dataHome)))

    return VERSION.test(version) ? version : undefined
  } catch {
    return undefined
  }
}

export function placeVersion(dataHome: DataHome, version: string, fill: (dir: string) => void): string {
  const root = versionsDir(dataHome)
  const target = join(root, version)
  const fresh = join(root, `.${version}-${process.pid}`)
  const stale = join(root, `.${version}-${process.pid}-old`)

  mkdirSync(root, { recursive: true })
  rmSync(fresh, { recursive: true, force: true })
  mkdirSync(fresh)
  fill(fresh)

  if (existsSync(target)) {
    renameSync(target, stale)
  }

  renameSync(fresh, target)
  rmSync(stale, { recursive: true, force: true })

  return target
}

export function pointCurrent(dataHome: DataHome, version: string): string | undefined {
  const was = currentVersion(dataHome)
  const link = currentDir(dataHome)
  const next = `${link}.${process.pid}`

  rmSync(next, { force: true })
  symlinkSync(join('versions', version), next)
  renameSync(next, link)

  return was
}

export function pruneVersions(dataHome: DataHome, keep: readonly (string | undefined)[]): void {
  const root = versionsDir(dataHome)

  if (!existsSync(root)) {
    return
  }

  const stale = Date.now() - HOUR

  for (const name of readdirSync(root)) {
    const left = name.startsWith('.') && (statSync(join(root, name), { throwIfNoEntry: false })?.mtimeMs ?? 0) < stale

    if (left || (!name.startsWith('.') && !keep.includes(name))) {
      rmSync(join(root, name), { recursive: true, force: true })
    }
  }
}
