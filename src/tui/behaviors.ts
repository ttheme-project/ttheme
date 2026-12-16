import { edit } from './field.ts'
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

export interface Cycle {
  at(): number
  count(): number
  to(index: number): void
}

export function cycling(cycle: Cycle, keys: readonly string[] = LINE_KEYS, edges = false): Action[] {
  const move: Action = {
    name: 'move',
    keys,
    run: (key) => {
      const count = Math.max(1, cycle.count())
      cycle.to((cycle.at() + ((lineStep(key, true) ?? 1) < 0 ? count - 1 : 1)) % count)
    },
  }

  if (!edges) {
    return [move]
  }

  return [
    move,
    {
      name: 'edge',
      keys: ['home', 'end'],
      run: (key) => cycle.to(key === 'home' ? 0 : Math.max(0, cycle.count() - 1)),
    },
  ]
}

export interface Editing {
  text(): string
  set(next: string): void
  accept?(ch: string): boolean
  typed?(key: string): string
}

export function editing(input: Editing, name = 'type'): Action {
  return {
    name,
    keys: [ANY],
    run: (key) => {
      const next = edit(input.text(), input.typed ? input.typed(key) : key, (ch) => input.accept?.(ch) ?? true)

      if (next === undefined) {
        return false
      }

      input.set(next)
    },
  }
}

export function into(field: { value: string }, after: () => void): Editing {
  return {
    text: () => field.value,
    set: (next) => {
      field.value = next
      after()
    },
  }
}

export function clearing(text: () => string, clear: () => void, keys: readonly string[] = ['esc', 'ctrl-u']): Action {
  return { name: 'clear', keys, enabled: () => text() !== '', run: clear }
}

export interface Choosing {
  step(by: -1 | 1): void
}

export function choosing(choice: Choosing, keys: readonly [string, string] = ['left', 'right']): Action[] {
  return [
    { name: 'previous', keys: [keys[0]], run: () => choice.step(-1) },
    { name: 'next', keys: [keys[1]], run: () => choice.step(1) },
  ]
}
