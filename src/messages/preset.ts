import { row } from './row.ts'

export interface PresetSummary {
  mode: string
  pictures: boolean
  startup: string | undefined
  pins: number
}

export function summaryOf({ mode, pictures, startup, pins }: PresetSummary): string {
  return [
    mode,
    ...(pictures ? [] : ['no pictures']),
    startup === undefined ? 'off' : `new tabs ${startup}`,
    pins === 0 ? 'no pins' : `${pins} pin${pins === 1 ? '' : 's'}`,
  ].join(', ')
}

export function presetOn(name: string, summary: string): string {
  return row('Preset', `${name}  ${summary}`)
}

export function alreadyOn(name: string): string {
  return row('Already on', `preset ${name}`)
}

export function made(name: string, from: string): string {
  return row('Made', `preset ${name}, a copy of ${from}`)
}

export function makeAsk(name: string, from: string): string {
  return `No preset ${name} yet, make it as a copy of ${from}?`
}

export function badName(name: string): string {
  return `a preset's name is lowercase letters, digits, - and _, starting with a letter or digit, at most 32: ${name}`
}

export function listed(name: string, on: boolean, summary: string, width: number): string {
  return `${on ? '*' : ' '} ${name.padEnd(width)}  ${summary}`
}
