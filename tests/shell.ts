import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SHELL = join(import.meta.dirname, '..', 'shell')
const SOURCED = /^ *source "\$TTHEME_CODE\/((?:layer|preview)\/[^"/]+\.(?:zsh|bash))"(?: \|\| return 1)?$/gm

const version = spawnSync('bash', ['-c', 'echo $(( BASH_VERSINFO[0] * 100 + BASH_VERSINFO[1] ))'], {
  encoding: 'utf8',
})

export const oldBash = Number(version.stdout) >= 501 ? false : 'the bash here is older than the 5.1 its layer needs'

export function shellText(file: string): string {
  return readFileSync(join(SHELL, file), 'utf8').replace(SOURCED, (_, part: string) =>
    shellText(part).replace(/\n$/, ''),
  )
}

export function shellFiles(): string[] {
  return [
    ...['zsh', 'bash'].flatMap((shell) => [`ttheme.${shell}`, `preview.${shell}`, `launch-tab.${shell}`]),
    ...['layer', 'preview', 'adapters'].flatMap((dir) => readdirSync(join(SHELL, dir)).map((file) => join(dir, file))),
  ].map((file) => join('shell', file))
}

export function shellFunction(file: string, name: string): string {
  const found = new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, 'm').exec(shellText(file))
  assert.ok(found, `${name} in shell/${file} or the parts it sources`)

  return found[0]
}
