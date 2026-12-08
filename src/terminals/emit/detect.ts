import { type Clue, cluesOf, DETECTION, outerOf } from '../../core/terminals.ts'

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
