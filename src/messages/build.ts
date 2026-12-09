import { row } from './row.ts'

export function onlyTomlFiles(at: string): string {
  return `${at}/ holds only <name>.toml files, no folders`
}

export function builtinName(name: string): string {
  return `name must be "${name}", the built-in marketplace's name`
}

export function slugHeldTwice(slug: string, first: string): string {
  return `holds ${slug}, which ${first} holds too, a slug is used once in a marketplace`
}

export function characterSlug(id: string): string {
  return `a palette of a character takes its id for a slug: ${id}`
}

export function notMirrored(file: string): string {
  return `its other mode is not the mirror of its colors, run \`bun tools/palette/light.ts --write ${file}\``
}

export function setOfWork(dir: string, set: string): string {
  return `a built-in palette sits in ${dir}/${set}.toml, its work's set`
}

export function needsBun(): string {
  return 'needs bun, run it from a checkout with `bun src/bin.ts build`'
}

export function inOtherMode(palette: string): string {
  return `${palette} in its other mode`
}

export function violation(palette: string, rule: string, detail: string): string {
  return `  ✗ ${palette} [${rule}] ${detail}`
}

export function violationCount(count: number): string {
  return `${count} contrast violation(s), fix the palette`
}

export function emitted(id: string, label: string): string {
  return `  ${row(id, label)}`
}

export function palettesLabel(count: number, limits: string | undefined): string {
  return `${count} palettes${limits ? `  (${limits})` : ''}`
}

export function noFilesLabel(limits: string | undefined): string {
  return `no files  (${limits ?? 'nothing to write'})`
}

export function filesLabel(paths: string[]): string {
  return paths.join(' ')
}

export function noPalettes(): string {
  return 'the built-in palettes need at least one palette'
}

export function unquotable(palette: string, field: string): string {
  return `${palette}: "${field}" contains a character that breaks zsh quoting`
}

export function built(palettes: number, works: number, files: number): string {
  return `${palettes} palettes, ${works} works, ${files} files in dist/`
}
