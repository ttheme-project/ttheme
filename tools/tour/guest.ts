import { readFileSync, writeFileSync } from 'node:fs'
import { OFFICIAL, tailOf } from '../../src/core/theme.ts'
import { builtinPath, find, readAvailable } from '../../src/store/available.ts'
import { homesOf } from '../../src/store/paths.ts'

const [name = ''] = process.argv.slice(2)
const homes = homesOf()
const path = builtinPath(homes.dataHome)
const builtin = JSON.parse(readFileSync(path, 'utf8')) as { palettes: { name: string }[] }
const guest = { ...find(readAvailable(homes).palettes, name), name: `${OFFICIAL}/${tailOf(name)}` }

writeFileSync(path, JSON.stringify({ ...builtin, palettes: [...builtin.palettes, guest] }))
