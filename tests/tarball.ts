import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const TOP = 'ttheme-pastel-HEAD'

export function tarballOf(files: Record<string, string>): Uint8Array {
  const base = mkdtempSync(join(tmpdir(), 'ttheme-tarball-'))

  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(base, TOP, path)), { recursive: true })
    writeFileSync(join(base, TOP, path), text)
  }

  return new Uint8Array(
    execFileSync('tar', ['-czf', '-', '-C', base, TOP], { env: { ...process.env, COPYFILE_DISABLE: '1' } }),
  )
}
