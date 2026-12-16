import { afterAll, beforeAll, mock, setSystemTime } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const run = tmpdir()
let own = ''

for (const name of Object.keys(process.env)) {
  if (name.startsWith('GIT_')) {
    delete process.env[name]
  }
}

beforeAll(() => {
  own = mkdtempSync(join(run, 'file-'))
  process.env.TMPDIR = own
})

afterAll(() => {
  mock.restore()
  setSystemTime()
  process.env.TMPDIR = run
  rmSync(own, { recursive: true, force: true })
})
