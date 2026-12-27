import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from '../root.ts'
import { fetchedOfficial, loadCommons, writeSiteCommons } from './build.ts'
import { bundleJson, bundleOf } from './emit-manifest.ts'

const out = join(ROOT, 'site', '.dev')

const themes = await fetchedOfficial(loadCommons())

mkdirSync(out, { recursive: true })

writeFileSync(join(out, 'builtin.json'), bundleJson(bundleOf(themes)))

writeSiteCommons()
