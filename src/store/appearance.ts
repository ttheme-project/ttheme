import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { MODES, type Mode } from '../core/mode.ts'
import { writeAtomic } from './edits.ts'
import type { Host } from './host.ts'
import { stateRoot } from './paths.ts'

export function appearancePath(): string {
  return join(stateRoot(), 'appearance')
}

export function readAppearance(): Mode | undefined {
  try {
    const text = readFileSync(appearancePath(), 'utf8').trim()

    return MODES.find((mode) => mode === text)
  } catch {
    return undefined
  }
}

const PORTAL = [
  'call',
  '--session',
  '--timeout',
  '2',
  '--dest',
  'org.freedesktop.portal.Desktop',
  '--object-path',
  '/org/freedesktop/portal/desktop',
  '--method',
]

const PORTAL_WAIT_MS = 1500

const schemes = new WeakMap<Host, number | undefined>()

function askPortal(host: Host): number | undefined {
  const bus =
    host.env.DBUS_SESSION_BUS_ADDRESS || (host.env.XDG_RUNTIME_DIR && existsSync(join(host.env.XDG_RUNTIME_DIR, 'bus')))

  if (host.platform === 'darwin' || host.platform === 'win32' || !bus) {
    return undefined
  }

  for (const method of ['org.freedesktop.portal.Settings.ReadOne', 'org.freedesktop.portal.Settings.Read']) {
    const asked = Date.now()
    const answer = host.run('gdbus', [...PORTAL, method, 'org.freedesktop.appearance', 'color-scheme'])
    const scheme = /uint32 (\d)/.exec(answer ?? '')?.[1]

    if (scheme !== undefined) {
      return Number(scheme)
    }

    if (Date.now() - asked >= PORTAL_WAIT_MS) {
      return undefined
    }
  }

  return undefined
}

export function portalScheme(host: Host): number | undefined {
  if (!schemes.has(host)) {
    schemes.set(host, askPortal(host))
  }

  return schemes.get(host)
}

export function portalAppearance(host: Host): Mode | undefined {
  const scheme = portalScheme(host)

  return scheme === undefined ? undefined : scheme === 1 ? 'dark' : 'light'
}

export function portalStates(host: Host): boolean {
  const scheme = portalScheme(host)

  return scheme === 1 || scheme === 2
}

export function systemAppearance(host: Host): Mode | undefined {
  if (host.platform === 'darwin') {
    return host.run('defaults', ['read', '-g', 'AppleInterfaceStyle']) === 'Dark' ? 'dark' : 'light'
  }

  const portal = portalAppearance(host)

  if (portal) {
    return portal
  }

  const scheme =
    host.platform === 'linux'
      ? host.run('gsettings', ['get', 'org.gnome.desktop.interface', 'color-scheme'])
      : undefined

  if (scheme === undefined) {
    return undefined
  }

  return scheme.includes('prefer-dark') ? 'dark' : 'light'
}

export function forgetAppearance(): void {
  rmSync(appearancePath(), { force: true })
}

export function knowAppearance(host: Host, again = false): Mode | undefined {
  const known = again ? undefined : readAppearance()

  if (known) {
    return known
  }

  const seen = systemAppearance(host)

  if (seen) {
    writeAtomic(appearancePath(), `${seen}\n`)
  }

  return seen
}
