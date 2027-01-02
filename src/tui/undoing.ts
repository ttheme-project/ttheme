import { redoes, redoMore, undoes, undoMore } from '../messages/tui/undoing.ts'
import type { Topic } from './help.ts'
import type { Action } from './kit/action.ts'

interface Undoing {
  undo: () => boolean
  redo: () => boolean
}

export function undoing(host: Undoing, letters = true): Action[] {
  return [
    {
      name: 'undo',
      keys: letters ? ['u', 'undo'] : ['undo'],
      run: () => {
        host.undo()
      },
    },
    {
      name: 'redo',
      keys: ['ctrl-r', 'redo'],
      run: () => {
        host.redo()
      },
    },
  ]
}

export function undoTopics(group: string, press?: (key: string) => void, letters = true): Topic[] {
  const runs = (key: string) => (press ? { run: () => press(key) } : {})

  return [
    { group, keys: letters ? 'u / ctrl+z' : 'ctrl+z', does: undoes(), more: undoMore(), onBar: true, ...runs('undo') },
    { group, keys: 'ctrl+r / ctrl+y', does: redoes(), more: redoMore(), onBar: true, ...runs('redo') },
  ]
}
