import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Bundled, builtinPath, writeCommons } from '../src/store/available.ts'
import { type Homes, ttData } from '../src/store/paths.ts'

export function writeBundled(homes: Homes, { builtin, commons }: Bundled): void {
  const current = join(ttData(homes.dataHome), 'current')

  if (!existsSync(current)) {
    mkdirSync(join(ttData(homes.dataHome), 'versions', '0.0.0'), { recursive: true })
    symlinkSync(join('versions', '0.0.0'), current)
  }

  writeFileSync(builtinPath(homes.dataHome), `${JSON.stringify(builtin, null, 2)}\n`)
  writeCommons(homes.cacheHome, commons)
}
