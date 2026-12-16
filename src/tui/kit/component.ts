import { appendFileSync } from 'node:fs'
import { type Action, keysHandled, live } from './action.ts'

export type Role = 'listbox' | 'textbox' | 'dialog' | 'form' | 'radiogroup' | 'group' | 'switch' | 'spinbutton'

export interface Item {
  value: string
  label: string
}

export interface Component {
  id: string
  role: Role
  value?: string
  text?: string
  items?: () => readonly Item[]
  seek?: readonly string[]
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
  seek?: readonly string[]
  actions: { name: string; keys: readonly string[] }[]
}

function shown(screen: string, { id, actions, items, ...rest }: Component): Shown {
  return {
    id: `${screen}/${id}`,
    ...rest,
    ...(items ? { items: items() } : {}),
    actions: actions.filter((action) => live(action)).map(({ name, keys }) => ({ name, keys })),
  }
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
        pid: process.pid,
        keys: keysHandled(),
        screen: snapshot.screen,
        focused: `${snapshot.screen}/${snapshot.focused}`,
        components: snapshot.components.map((component) => shown(snapshot.screen, component)),
      })}\n`,
    )
  } catch {}
}
