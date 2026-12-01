import type { Result, Task } from './render.ts'

export function answerFor<T extends Task>(answer: Result<Task>): Result<T> {
  return answer as Result<T>
}
