export type Mode = 'dark' | 'light'

export type Setting = Mode | 'system'

export const MODE_KEY = 'ttheme-site-mode'

export const MODE_EVENT = 'ttheme:mode'

export function settingOf(value: string | null): Setting {
  return value === 'dark' || value === 'light' ? value : 'system'
}

export function nextOf(setting: Setting, systemLight: boolean): Setting {
  const system = modeFor('system', systemLight)

  if (setting === 'system') return otherOf(system)

  return setting === system ? 'system' : system
}

export function modeFor(setting: Setting, systemLight: boolean): Mode {
  if (setting === 'system') return systemLight ? 'light' : 'dark'

  return setting
}

export function otherOf(mode: Mode): Mode {
  return mode === 'dark' ? 'light' : 'dark'
}
