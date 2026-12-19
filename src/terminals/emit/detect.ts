import {
  type Clue,
  cluesOf,
  DETECTION,
  KNOWN,
  type Known,
  outerOf,
  packedVersion,
  sinceOf,
  versionSource,
} from '../../core/terminals.ts'

const quote = (text: string) => `'${text.replaceAll("'", "'\\''")}'`

function ref(name: string): string {
  const outer = outerOf(name)

  return outer === undefined ? `$${name}` : `\${${outer}:-$${name}}`
}

function test(clue: Clue): string {
  if ('set' in clue) {
    return `-n ${ref(clue.set)}`
  }

  if ('unset' in clue) {
    return `-z ${ref(clue.unset)}`
  }

  if ('equals' in clue) {
    return `${ref(clue.equals[0])} == ${quote(clue.equals[1])}`
  }

  return `${ref(clue.starts[0])} == ${quote(clue.starts[1])}*`
}

export function detectZsh(): string[] {
  return [
    '__tt_detect() {',
    ...DETECTION.flatMap((terminal, at) => [
      `  ${at === 0 ? 'if' : 'elif'} [[ ${cluesOf(terminal)
        .map((all) => all.map(test).join(' && '))
        .join(' || ')} ]]; then`,
      `    typeset -g TTHEME_ADAPTER=${terminal}`,
    ]),
    '  else',
    '    typeset -g TTHEME_ADAPTER=unknown',
    '  fi',
    '}',
  ]
}

function sinceCases(terminal: Known): string[] {
  const source = versionSource(terminal)
  const read = source && 'name' in source ? source : undefined
  const when = read?.when ? `[[ \${${read.when[0]}-} == ${quote(read.when[1])} ]] && ` : ''

  return sinceOf(terminal).map(([trait, needs]) => {
    const want = read?.packed ? packedVersion(needs) : needs

    if (!/^\d+(\.\d+)*$/.test(want)) {
      throw new Error(`${terminal} ${trait}: a version is digits and dots, not ${want}`)
    }

    return read
      ? `    (${terminal}:${trait}) ${when}__tt_at_least "\${${read.name}-}" ${want} ;;`
      : `    (${terminal}:${trait}) return 1 ;;`
  })
}

export function sinceZsh(): string[] {
  return ['__tt_since() {', '  case $1:$2 in', ...KNOWN.flatMap(sinceCases), '  esac', '}']
}
