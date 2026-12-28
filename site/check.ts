import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkTour } from './lib/tour-frames'

const SITE = import.meta.dirname
const stand = mkdtempSync(join(tmpdir(), 'ttheme-site-check-'))
let failed = 0

try {
  checkTour()

  writeFileSync(
    join(stand, 'assets.json'),
    JSON.stringify({ css: '', js: '', builder: '', fonts: [], terminals: {}, stickers: {}, reload: '' }),
  )
  writeFileSync(join(stand, 'marketplaces.json'), '[]')
  writeFileSync(join(stand, 'repo.json'), 'null')
  writeFileSync(join(stand, 'contributors.json'), JSON.stringify([{ login: '', id: 0 }]))
  writeFileSync(join(stand, 'art.json'), '{}')
  writeFileSync(join(stand, 'cast.json'), '{}')
  writeFileSync(join(stand, 'people.json'), '{}')
  writeFileSync(join(stand, 'places.json'), '{}')
  writeFileSync(join(stand, 'lineages.json'), '{}')
  writeFileSync(join(stand, 'skill.json'), 'null')
  writeFileSync(join(stand, 'commons.json'), '{"works":[]}')
  writeFileSync(join(stand, 'commands.json'), JSON.stringify({ sections: [], exits: [] }))
  writeFileSync(
    join(stand, 'tsconfig.json'),
    JSON.stringify({
      extends: join(SITE, 'tsconfig.json'),
      compilerOptions: {
        typeRoots: [join(SITE, 'node_modules', '@types')],
        paths: {
          '@/assets.json': [join(stand, 'assets.json')],
          '@/marketplaces.json': [join(stand, 'marketplaces.json')],
          '@/repo.json': [join(stand, 'repo.json')],
          '@/contributors.json': [join(stand, 'contributors.json')],
          '@/art.json': [join(stand, 'art.json')],
          '@/cast.json': [join(stand, 'cast.json')],
          '@/people.json': [join(stand, 'people.json')],
          '@/places.json': [join(stand, 'places.json')],
          '@/lineages.json': [join(stand, 'lineages.json')],
          '@/skill.json': [join(stand, 'skill.json')],
          '@/commons.json': [join(stand, 'commons.json')],
          '@/commands.json': [join(stand, 'commands.json')],
          '@/*': [join(SITE, '*')],
          '@dist/*': [join(SITE, '..', 'dist', '*')],
        },
      },
    }),
  )

  for (const project of [join(stand, 'tsconfig.json'), join(SITE, 'client')]) {
    const run = Bun.spawnSync([process.execPath, 'check', '-p', project], {
      stdout: 'inherit',
      stderr: 'inherit',
    })

    if (run.exitCode !== 0) {
      failed = run.exitCode ?? 1
      break
    }
  }
} finally {
  rmSync(stand, { recursive: true, force: true })
}

process.exitCode = failed
