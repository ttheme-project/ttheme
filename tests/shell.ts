import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SHELL = join(import.meta.dirname, '..', 'shell')
const SOURCED = /^source "\$TTHEME_CODE\/((?:layer|preview)\/[^"/]+\.zsh)"(?: \|\| return 1)?$/gm

export function shellText(file: string): string {
  return readFileSync(join(SHELL, file), 'utf8').replace(SOURCED, (_, part: string) =>
    shellText(part).replace(/\n$/, ''),
  )
}

export function shellFiles(): string[] {
  return [
    'ttheme.zsh',
    'preview.zsh',
    'launch-tab.zsh',
    ...['layer', 'preview', 'adapters'].flatMap((dir) => readdirSync(join(SHELL, dir)).map((file) => join(dir, file))),
  ].map((file) => join('shell', file))
}

export function shellFunction(file: string, name: string): string {
  const found = new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, 'm').exec(shellText(file))
  assert.ok(found, `${name} in shell/${file} or the parts it sources`)

  return found[0]
}
