import { appendFileSync } from 'node:fs'
import type { Action } from './action.ts'

export type Role = 'listbox' | 'textbox' | 'dialog' | 'form'

export interface Item {
  value: string
  label: string
}

export interface Component {
  id: string
  role: Role
  value?: string
  text?: string
  items?: readonly Item[]
  actions: readonly Action[]
}

export interface Snapshot {
  screen: string
  focused: string
  components: readonly Component[]
}

interface Shown {
  id: string
  role: Role
  value?: string
  text?: string
  items?: readonly Item[]
  actions: { name: string; keys: readonly string[] }[]
}

function shown({ actions, ...rest }: Component): Shown {
  return { ...rest, actions: actions.map(({ name, keys }) => ({ name, keys })) }
}

let seq = 0

export function record(file: string | undefined, snapshot: Snapshot): void {
  if (!file) {
    return
  }

  seq += 1

  try {
    appendFileSync(
      file,
      `${JSON.stringify({
        seq,
        screen: snapshot.screen,
        focused: snapshot.focused,
        components: snapshot.components.map(shown),
      })}\n`,
    )
  } catch {}
}
