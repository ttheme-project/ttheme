import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { problems } from './agents.ts'

test('the instruction files keep to their budgets', () => {
  assert.deepEqual(problems(), [])
})

test('a CLAUDE.local.md git ignores still stops Claude Code reading AGENTS.md, so it is refused too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ttheme-agents-'))

  execFileSync('git', ['init', '-q'], { cwd: dir })
  writeFileSync(join(dir, '.gitignore'), 'CLAUDE.local.md\n')
  writeFileSync(join(dir, 'AGENTS.md'), '# AGENTS.md\n')
  writeFileSync(join(dir, 'CLAUDE.local.md'), 'private\n')

  assert.deepEqual(
    problems(dir).map((line) => line.split(' ')[0]),
    ['CLAUDE.local.md'],
  )
  rmSync(dir, { recursive: true, force: true })
})
