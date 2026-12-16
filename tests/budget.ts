import { readFileSync } from 'node:fs'

const BUDGETS = new Map([
  ['fmt', 1],
  ['check', 5],
  ['test', 30],
])

const UNITS = new Map([
  ['ms', 0.001],
  ['s', 1],
  ['m', 60],
])

const [file] = process.argv.slice(2)

if (!file) {
  console.error('usage: bun tests/budget.ts <mise run output> — fails when a task took longer than its budget')
  process.exit(2)
}

const took = new Map<string, number>()
const ESC = String.fromCodePoint(27)
const text = readFileSync(file, 'utf8').replaceAll(new RegExp(`${ESC}\\[[\\d;]*m`, 'g'), '')

for (const match of text.matchAll(/^\[([\w:.-]+)\] (?:passed in|Finished in) ([\d.]+)(ms|s|m)\b/gm)) {
  const [, task, amount, unit] = match

  if (task && amount && unit) {
    took.set(task, Number(amount) * (UNITS.get(unit) ?? 1))
  }
}

const over = [...BUDGETS].filter(([task, budget]) => (took.get(task) ?? 0) > budget)

for (const [task, budget] of BUDGETS) {
  const seconds = took.get(task)

  if (seconds !== undefined) {
    console.log(`budget: ${task} took ${seconds.toFixed(2)} s of its ${budget} s`)
  }
}

if (over.length > 0) {
  console.error(
    `budget: ${over.map(([task, budget]) => `${task} took ${took.get(task)?.toFixed(2)} s, over its ${budget} s`).join('; ')}`,
  )
  process.exit(1)
}
