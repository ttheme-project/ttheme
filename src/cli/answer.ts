import type { Problem } from '../core/anchors.ts'
import { exitDone, exitFailed, exitInput, exitNetwork, exitUnchanged } from '../messages/answer.ts'
import { Unreachable } from '../store/available.ts'

export const EXIT = { done: 0, failed: 1, unchanged: 2, input: 3, network: 4 } as const

export const EXIT_CODES: [string, string][] = [
  [String(EXIT.done), exitDone()],
  [String(EXIT.failed), exitFailed()],
  [String(EXIT.unchanged), exitUnchanged()],
  [String(EXIT.input), exitInput()],
  [String(EXIT.network), exitNetwork()],
]

export class InputError extends Error {
  readonly problems: Problem[]

  constructor(message: string, problems: Problem[] = []) {
    super(message)
    this.problems = problems
  }
}

interface Answer {
  status: 'done' | 'unchanged' | 'error'
}

export function emit<T extends Answer>(value: T): void {
  process.stdout.write(`${JSON.stringify(value, undefined, 2)}\n`)
}

export function cutOff(error: Error): boolean {
  return error.name === 'TimeoutError' || (error instanceof TypeError && error.message === 'terminated')
}

export function failureOf(error: Error, input: boolean) {
  if (input || error instanceof InputError) return { code: EXIT.input, reason: 'input' }

  if (error instanceof Unreachable || cutOff(error)) return { code: EXIT.network, reason: 'network' }

  return { code: EXIT.failed, reason: 'failed' }
}
