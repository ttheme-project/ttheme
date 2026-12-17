import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { isTerminal, traitsOf, WIRED } from '../../src/core/terminals.ts'
import {
  BRIDGES,
  cellValue,
  COLUMNS,
  FACTS,
  glob,
  KINDS,
  lacking,
  readCompat,
  readGaps,
  readTable,
  SPEC,
} from './facts.ts'
import { JOURNEYS } from './journeys.ts'
import { BEHAVIOR, CAPABILITIES, type Capability, MEASURED, REFERENCE, TERMS, WIRING } from './terms.ts'

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

test('every terminal ttheme knows runs the journeys, the reference first', () => {
  assert.equal(TERMS[0], REFERENCE)

  for (const id of WIRED) {
    assert.ok((TERMS as readonly string[]).includes(id), `${id} is wired but has no parity column`)
  }

  for (const term of TERMS) {
    assert.ok(isTerminal(term), `${term} is no terminal`)
    assert.ok(WIRING[term] === undefined || WIRED.includes(WIRING[term]), term)
  }
})

const shards = (name: string) => {
  const whole = readFileSync(join(import.meta.dirname, '..', '..', '.github', 'workflows', name), 'utf8')
  const text = whole.slice(Math.max(0, whole.search(/^ {2}(parity|flakes):$/m)))

  return {
    list: /^\s+shard: \[([\d, ]+)\]$/m.exec(text)?.[1]?.split(',').map(Number) ?? [],
    flags: /^\s+SHARD: (.+)$/m.exec(text)?.[1] ?? '',
  }
}

test("the ci workflow's parity jobs are shards 1 to N, each once", () => {
  const { list, flags } = shards('ci.yml')
  assert.ok(list.length > 1)
  assert.deepEqual(
    list,
    Array.from({ length: list.length }, (_, i) => i + 1),
  )
  assert.match(flags, /^--shard \$\{\{ matrix\.shard \}\}\/\$\{\{ strategy\.job-total \}\} /)
})

test("the nightly walks parity again in the ci workflow's shards", () => {
  assert.deepEqual(shards('nightly.yml'), shards('ci.yml'))
})

test("the model's terminals behave the way mise run compat measured them", () => {
  const compat = readCompat()

  for (const term of TERMS) {
    for (const { id, holds } of MEASURED) {
      const result = compat.result(term, id)

      if (result === 'pass' || result === 'fail') {
        assert.equal(holds(BEHAVIOR[term]), result === 'pass', `${term} ${id}: compat measured ${result}`)
      }
    }
  }
})

test('every measured case the model leans on is one mise run compat records', () => {
  const { cases } = readCompat()

  for (const { id } of [...MEASURED, ...BRIDGES]) {
    assert.ok(cases.includes(id), `compat records no ${id}`)
  }
})

test('the journeys compat also walks in a real window end as compat measured them there', () => {
  const compat = readCompat()
  const table = readTable()

  for (const term of TERMS) {
    const fact = (id: string) => (table.has(id) ? cellValue(table, id, term) : undefined)

    for (const { id, holds } of BRIDGES) {
      const result = compat.result(term, id)

      if (result === 'pass' || result === 'fail') {
        assert.equal(holds(fact), result === 'pass', `${term} ${id}: compat measured ${result}`)
      }
    }
  }
})

test('journeys are named once and say what they cover', () => {
  const ids = JOURNEYS.map((journey) => journey.id)
  assert.equal(new Set(ids).size, ids.length)

  for (const journey of JOURNEYS) {
    assert.match(journey.id, /^[a-z][a-z-]*$/)
    assert.ok(journey.about.length > 10, journey.id)
  }
})

test('facts.tsv holds every journey for every terminal against one spec, and nothing else', () => {
  const head = readFileSync(FACTS, 'utf8').split('\n')[0]?.split('\t')
  assert.deepEqual(head, ['fact', ...COLUMNS])
  const table = readTable()
  const journeys = new Set([...table.keys()].map((id) => id.replace(/\..*/s, '')))
  assert.deepEqual([...journeys].sort(byText), JOURNEYS.map((journey) => journey.id).sort(byText))

  for (const [id, row] of table) {
    for (const column of COLUMNS) {
      assert.ok(row.has(column), `${id} has no ${column} cell`)
    }

    assert.notEqual(row.get(SPEC), '=', `${id}: the spec holds values, never =`)
  }
})

test('every gap names a terminal, a kind, a reason and facts that exist', () => {
  const ids = [...readTable().keys()]

  for (const gap of readGaps()) {
    assert.ok((TERMS as readonly string[]).includes(gap.term), `unknown terminal ${gap.term}`)
    assert.ok((KINDS as readonly string[]).includes(gap.kind), `${gap.term} ${gap.fact}: unknown kind ${gap.kind}`)
    assert.ok(gap.reason.length > 20, `${gap.term} ${gap.fact} gives no reason`)
    const capability = lacking(gap)

    if (capability) {
      assert.ok(capability in CAPABILITIES, `${gap.term} ${gap.fact}: no capability ${capability}`)
      continue
    }

    assert.ok(
      ids.some((id) => glob(gap.fact, id)),
      `${gap.term} ${gap.fact} matches no fact`,
    )
  }
})

test('a terminal says once why it lacks a capability, and only one the model says it lacks', () => {
  const gaps = readGaps()

  for (const term of TERMS) {
    for (const capability of Object.keys(CAPABILITIES) as Capability[]) {
      const rows = gaps.filter((gap) => gap.term === term && lacking(gap) === capability)
      assert.equal(rows.length, CAPABILITIES[capability](term) ? 0 : 1, `${term} @${capability}`)
    }
  }
})

test('the TUI gives a tab that never painted its colors back by asking first only in the terminals whose bare resets leave the drawn colors as they were', () => {
  assert.deepEqual(
    TERMS.filter((term) => traitsOf(term).resetless === true),
    TERMS.filter((term) => BEHAVIOR[term].resets !== true),
  )
})
