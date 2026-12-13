export const ANY = 'any'

export interface Action {
  name: string
  keys: readonly string[]
  enabled?(): boolean
  // biome-ignore lint/suspicious/noConfusingVoidType: false hands the key on to the next action, and a handler that returns nothing keeps it
  run(key: string): boolean | void
}

let handled = 0

export function live(action: Action): boolean {
  return action.enabled?.() !== false
}

export function dispatch(actions: readonly Action[], key: string): boolean {
  handled += 1

  for (const action of actions) {
    if ((action.keys.includes(key) || action.keys.includes(ANY)) && live(action) && action.run(key) !== false) {
      return true
    }
  }

  return false
}

export function keysHandled(): number {
  return handled
}
