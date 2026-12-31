import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { oldBash } from '../../tests/shell.ts'
import type { Work } from '../core/commons.ts'
import type { PaletteEntry } from '../core/manifest.ts'
import { shellTables } from './emit-shell.ts'

function entry(name: string, subject?: string, partial: Partial<PaletteEntry> = {}): PaletteEntry {
  return {
    name,
    ...(subject ? { subject } : {}),
    background: '#101010',
    foreground: '#f0f0f0',
    cursor: '#e0c060',
    selection: '#303060',
    ansi: Array.from({ length: 16 }, () => '#808080'),
    gate: [],
    backdrop: { slot: 'cursor', color: '#e0c060', opacity: 0.2 },
    ...partial,
  }
}

const WORKS: Work[] = [
  {
    id: 'glass-arcade',
    name: 'Glass Arcade',
    characters: [{ id: 'lumi', native: ['ルミ'], danbooru: 'lumi_(glass_arcade)', also: ['night-parade'] }],
  },
  { id: 'night-parade', name: "Night Parade's Eve", characters: [] },
  { id: 'starfall', name: 'Starfall', native: 'スターフォール', characters: [{ id: 'orla' }] },
]

const PALETTES = [
  entry('ttheme-project@ttheme/ember'),
  entry('kai@dust/glow'),
  entry('kai@dust/orla', 'starfall/orla'),
  entry('ttheme-project@ttheme/lumi', 'glass-arcade/lumi', {
    other: { background: '#f0f0f0', foreground: '#101010', cursor: '#806020', selection: '#c0c0e0', ansi: [] },
  }),
  entry('ttheme-project@ttheme/orla', 'starfall/orla'),
]

test('palettes.zsh tells the shell what each palette is of, which works hold them, and which palettes a bare name means', () => {
  const text = shellTables(PALETTES, WORKS).palettes

  const line = (name: string) => text.split('\n').find((l) => l.startsWith(`typeset -ga ${name}=`))
  const table = (name: string) => text.slice(text.indexOf(`typeset -gA ${name}=(`)).split('\n)')[0] ?? ''

  assert.equal(
    line('TTHEME_ORDER'),
    'typeset -ga TTHEME_ORDER=(ttheme-project@ttheme/lumi ttheme-project@ttheme/orla kai@dust/orla ttheme-project@ttheme/ember kai@dust/glow)',
  )
  assert.equal(line('TTHEME_WORKS'), 'typeset -ga TTHEME_WORKS=(glass-arcade night-parade starfall)')
  assert.match(table('TTHEME_SUBJECT'), /^ {2}ttheme-project@ttheme\/lumi +"glass-arcade\/lumi"$/m)
  assert.doesNotMatch(table('TTHEME_SUBJECT'), /glow|ember/)
  assert.match(table('TTHEME_ALSO'), /^ {2}ttheme-project@ttheme\/lumi +"night-parade"$/m)
  assert.match(table('TTHEME_WORK_NAME'), /^ {2}night-parade +"Night Parade's Eve"$/m)
  assert.match(table('TTHEME_WORK_NATIVE'), /^ {2}starfall +"スターフォール"$/m)
  assert.match(table('TTHEME_SHORT'), /^ {2}orla +"kai@dust\/orla ttheme-project@ttheme\/orla"$/m)
  assert.match(table('TTHEME_SHORT'), /^ {2}ember +"ttheme-project@ttheme\/ember"$/m)
  assert.match(table('TTHEME_NATIVE_NAMES'), /^ {2}ttheme-project@ttheme\/lumi +"ルミ"$/m)
  assert.match(table('TTHEME_CHARACTER'), /^ {2}ttheme-project@ttheme\/lumi +"lumi"$/m)
})

test('start.zsh holds what a new tab reads: the palettes, their order, and the startup palette in its other mode with the name and shelf it is shown with', () => {
  const { palettes, start } = shellTables(PALETTES, WORKS, { startup: 'ttheme-project@ttheme/lumi' })
  const block = (text: string, name: string) => text.slice(text.indexOf(`typeset -gA ${name}=(`)).split('\n)')[0] ?? ''
  const line = (text: string, name: string) => text.split('\n').find((l) => l.startsWith(`typeset -ga ${name}=`))

  assert.equal(block(start, 'TTHEME_PALETTE'), block(palettes, 'TTHEME_PALETTE'))
  assert.equal(line(start, 'TTHEME_ORDER'), line(palettes, 'TTHEME_ORDER'))
  assert.match(start, /^typeset -g TTHEME_STARTUP=ttheme-project@ttheme\/lumi$/m)
  assert.match(start, /^typeset -g TTHEME_STARTUP_OTHER="#f0f0f0 #101010 #806020 #c0c0e0"$/m)
  assert.match(
    start,
    /^typeset -g TTHEME_STARTUP_LABEL="lumi" TTHEME_STARTUP_SHELF="ttheme-project@ttheme \/ Glass Arcade"$/m,
  )
  assert.match(block(palettes, 'TTHEME_LABEL'), /^ {2}ttheme-project@ttheme\/ember +"ember"$/m)
  assert.match(block(palettes, 'TTHEME_LABEL'), /^ {2}ttheme-project@ttheme\/orla +"ttheme-project@ttheme\/orla"$/m)
  assert.match(block(palettes, 'TTHEME_LABEL'), /^ {2}kai@dust\/orla +"kai@dust\/orla"$/m)
  assert.match(block(palettes, 'TTHEME_SHELF'), /^ {2}kai@dust\/orla +"kai@dust \/ Starfall"$/m)
  assert.match(block(palettes, 'TTHEME_SHELF'), /^ {2}kai@dust\/glow +"kai@dust"$/m)
  assert.doesNotMatch(start, /TTHEME_SUBJECT|TTHEME_SWATCH|TTHEME_SHORT|TTHEME_LABEL=/)
})

const DUMP = {
  zsh: `source $1
for name in \${(k)parameters[(I)TTHEME_*]}; do
  case \${(Pt)name} in
    association*)
      typeset -A table=("\${(@Pkv)name}")
      for key in "\${(@k)table}"; do print -r -- "$name $key \${table[$key]}"; done ;;
    array*) print -r -- "$name \${(j: | :)\${(@P)name}}" ;;
    *) print -r -- "$name \${(P)name}" ;;
  esac
done`,
  bash: `source "$1"
for name in "\${!TTHEME_@}"; do
  declare -n table=$name
  case $(declare -p "$name") in
    'declare -A'*) for key in "\${!table[@]}"; do printf '%s\\n' "$name $key \${table[$key]}"; done ;;
    'declare -a'*)
      printf -v all ' | %s' "\${table[@]}"
      printf '%s\\n' "$name \${all:3}" ;;
    *) printf '%s\\n' "$name $table" ;;
  esac
done`,
}

test('bash reads the same values out of both tables as zsh', { skip: oldBash }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ttheme-tables-'))
  const tables = shellTables(PALETTES, WORKS, { startup: 'ttheme-project@ttheme/lumi' })

  for (const [name, text] of Object.entries(tables)) {
    const file = join(dir, `${name}.zsh`)
    writeFileSync(file, text)

    const [zsh, bash] = (['zsh', 'bash'] as const).map((shell) => {
      const read = spawnSync(shell, ['-c', DUMP[shell], shell, file], {
        encoding: 'utf8',
        env: { PATH: process.env.PATH },
      })

      assert.equal(read.stderr, '', shell)

      return read.stdout.split('\n').toSorted()
    })

    assert.ok((zsh?.length ?? 0) > 10, name)
    assert.deepEqual(bash, zsh, name)
  }
})
