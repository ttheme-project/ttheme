import { test } from 'bun:test'
import { join } from 'node:path'

test('the parity walk, recorded, with what the harness itself runs covered', async () => {
  process.argv = [
    process.argv[0] ?? 'bun',
    join(import.meta.dirname, 'run.ts'),
    '--record',
    ...(process.env.PT_RECORD_ARGS ?? '').split(' ').filter(Boolean),
  ]
  await import('./run.ts')
}, 3_600_000)
