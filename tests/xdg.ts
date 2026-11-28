import { type Homes, homesOf } from '../src/store/paths.ts'

const NAMES = ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_CACHE_HOME'] as const

export function homesIn(configHome: string): Homes {
  return homesOf({ XDG_CONFIG_HOME: configHome }, configHome)
}

export function pointXdg(configHome: string, homes: Homes = homesIn(configHome)): () => void {
  const saved = NAMES.map((name) => [name, process.env[name]] as const)

  process.env.XDG_CONFIG_HOME = homes.configHome
  process.env.XDG_DATA_HOME = homes.dataHome
  process.env.XDG_STATE_HOME = homes.stateHome
  process.env.XDG_CACHE_HOME = homes.cacheHome

  return () => {
    for (const [name, value] of saved) {
      if (value === undefined) {
        delete process.env[name]
      } else {
        process.env[name] = value
      }
    }
  }
}
