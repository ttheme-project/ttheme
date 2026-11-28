import { homedir } from 'node:os'
import { join } from 'node:path'

type Env = Record<string, string | undefined>

declare const base: unique symbol

export type DataHome = string & { readonly [base]: 'data' }

export type StateHome = string & { readonly [base]: 'state' }

export type CacheHome = string & { readonly [base]: 'cache' }

export interface Homes {
  configHome: string
  dataHome: DataHome
  stateHome: StateHome
  cacheHome: CacheHome
}

export function configHome(env: Env = process.env, home = homedir()): string {
  return env.XDG_CONFIG_HOME || join(home, '.config')
}

export function dataHome(env: Env = process.env, home = homedir()): DataHome {
  return (env.XDG_DATA_HOME || join(home, '.local', 'share')) as DataHome
}

export function stateHome(env: Env = process.env, home = homedir()): StateHome {
  return (env.XDG_STATE_HOME || join(home, '.local', 'state')) as StateHome
}

export function cacheHome(env: Env = process.env, home = homedir()): CacheHome {
  return (env.XDG_CACHE_HOME || join(home, '.cache')) as CacheHome
}

export function homesOf(env: Env = process.env, home = homedir()): Homes {
  return {
    configHome: configHome(env, home),
    dataHome: dataHome(env, home),
    stateHome: stateHome(env, home),
    cacheHome: cacheHome(env, home),
  }
}

export function ttData(dataHome: DataHome): string {
  return join(dataHome, 'ttheme')
}

export function ttState(stateHome: StateHome): string {
  return join(stateHome, 'ttheme')
}

export function ttCache(cacheHome: CacheHome): string {
  return join(cacheHome, 'ttheme')
}

export function ttTerminals(dataHome: DataHome): string {
  return join(ttData(dataHome), 'terminals')
}

export function ttShell(dataHome: DataHome): string {
  return join(ttData(dataHome), 'shell')
}

export function stateRoot(env: Env = process.env, home = homedir()): string {
  return ttState(stateHome(env, home))
}
