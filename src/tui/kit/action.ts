export const ANY = 'any'

export interface Action {
  name: string
  keys: readonly string[]
  // biome-ignore lint/suspicious/noConfusingVoidType: false hands the key on to the next action, and a handler that returns nothing keeps it
  run(key: string): boolean | void
}

export function dispatch(actions: readonly Action[], key: string): boolean {
  for (const action of actions) {
    if ((action.keys.includes(key) || action.keys.includes(ANY)) && action.run(key) !== false) {
      return true
    }
  }

  return false
}
