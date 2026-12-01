import { characters } from '../core/text.ts'

const CONTROL = /[\p{Cc}\p{Bidi_Control}]/u

const PASTE_MOST = 1024

function printable(key: string): boolean {
  return characters(key).length === 1 && !CONTROL.test(key)
}

export function plain(text: string): string {
  return characters(text.replace(/[\r\n\t]+/g, ' '))
    .filter(printable)
    .join('')
}

export function edit(value: string, key: string, accept: (ch: string) => boolean = () => true): string | undefined {
  if (key === 'backspace') {
    return characters(value).slice(0, -1).join('')
  }

  if (key === 'ctrl-u') {
    return ''
  }

  if (key === 'ctrl-w' || key === 'alt-backspace') {
    return value.replace(/\S*\s*$/, '')
  }

  return printable(key) && accept(key) ? value + key : undefined
}

export class Field {
  value: string

  constructor(value = '') {
    this.value = value
  }

  key(key: string): boolean {
    const next = edit(this.value, key)

    if (next === undefined) {
      return false
    }

    this.value = next

    return true
  }

  paste(text: string): void {
    this.value = characters(this.value + plain(text))
      .slice(0, PASTE_MOST)
      .join('')
  }
}
