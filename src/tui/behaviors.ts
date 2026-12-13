import { lineStep, pageStep } from './keys.ts'
import { type Action, ANY } from './kit/action.ts'

export const LINE_KEYS = ['down', 'up', 'ctrl-j', 'ctrl-k']

export const PAGE_KEYS = ['pgdn', 'pgup', 'home', 'end']

export interface Moving {
  move(delta: number): void
  page?(): number
}

export function navigation(list: Moving): Action[] {
  const move: Action = { name: 'move', keys: LINE_KEYS, run: (key) => list.move(lineStep(key) ?? 0) }

  if (!list.page) {
    return [move]
  }

  const size = list.page

  return [{ name: 'page', keys: PAGE_KEYS, run: (key) => list.move(pageStep(key, size()) ?? 0) }, move]
}

export function typing(edit: (key: string) => boolean, after: () => void, name = 'type'): Action {
  return {
    name,
    keys: [ANY],
    run: (key) => {
      if (!edit(key)) {
        return false
      }

      after()
    },
  }
}

export function clearing(text: () => string, clear: () => void, keys: readonly string[] = ['esc', 'ctrl-u']): Action {
  return { name: 'clear', keys, enabled: () => text() !== '', run: clear }
}
