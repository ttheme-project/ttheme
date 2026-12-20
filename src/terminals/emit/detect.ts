import {
  type Clue,
  cluesOf,
  DETECTION,
  engineOf,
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
  const read = versionSource(terminal)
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

export function cluesZsh(): string[] {
  const rows = KNOWN.filter((terminal) => DETECTION.includes(terminal))

  const condition = (terminal: Known | 'editor') =>
    cluesOf(terminal)
      .map((all) => all.map(test).join(' && '))
      .join(' || ')

  return [
    `typeset -ga TTHEME_ROWS=(${rows.join(' ')})`,
    `typeset -gA TTHEME_ENGINES=(${rows
      .flatMap((terminal) => {
        const engine = engineOf(terminal)

        return engine === undefined ? [] : [`${quote(engine)} ${terminal}`]
      })
      .join(' ')})`,
    '__tt_clues() {',
    '  case $1 in',
    ...[...rows, 'editor' as const].map((terminal) => `    (${terminal}) [[ ${condition(terminal)} ]] ;;`),
    '    (*) return 1 ;;',
    '  esac',
    '}',
    `typeset -ga TTHEME_MUTE=(${rows.filter((terminal) => engineOf(terminal) === undefined).join(' ')})`,
    '__tt_mute() {',
    '  local row',
    '  REPLY=',
    '  for row in $TTHEME_MUTE; do',
    '    __tt_clues $row || continue',
    '    [[ -z $REPLY ]] || return 1',
    '    REPLY=$row',
    '  done',
    '  [[ -n $REPLY ]]',
    '}',
    '__tt_ambiguous() {',
    '  local row',
    '  integer n=0',
    '  __tt_clues editor && return 1',
    '  for row in $TTHEME_ROWS; do __tt_clues $row && (( n++ )); done',
    '  (( n > 1 ))',
    '}',
  ]
}
