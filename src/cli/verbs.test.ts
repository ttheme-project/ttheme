import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { oldBash, shellFunction, shellText } from '../../tests/shell.ts'
import { VERB_SPECS } from './verbs.ts'

test('the shell completes every action src/verbs.ts lists', () => {
  const layer = shellText('ttheme.zsh')

  for (const verb of VERB_SPECS.filter((spec) => spec.actions)) {
    const completion = new RegExp(
      `\\$words\\[2\\] == ${verb.name} && \\$CURRENT == 3 \\]\\]; then\\n\\s+compadd -- (.+)\\n`,
    ).exec(layer)

    assert.deepEqual(
      completion?.[1]?.split(' '),
      verb.actions?.map(([usage]) => usage.split(' ')[0]),
    )
  }
})

test('the shell completes every flag of the verbs it carries, and the choices of one that takes a value, as src/verbs.ts lists them', () => {
  const layer = shellText('ttheme.zsh')
  const completion = /__tt_complete\(\) \{\n([\s\S]+?)\n {2}\}\n/.exec(layer)?.[1] ?? ''

  const missing = VERB_SPECS.filter((verb) => !verb.hidden && verb.section !== 'setup')
    .flatMap((verb) =>
      Object.entries(verb.flags ?? {}).flatMap(([flag, { choices = [] }]) =>
        choices.length > 0 ? [`--${flag}`, `compadd -- ${choices.join(' ')}`] : [`--${flag}`],
      ),
    )
    .filter((offer) => !completion.includes(offer))

  assert.deepEqual(missing, [])
})

function bashOffers(lines: readonly string[]): string[][] {
  const script = [
    'declare -A TTHEME_SHORT=() TTHEME_PINS=()',
    'TTHEME_PALETTES_IN=1 TTHEME_VERBS=() TTHEME_ORDER=() TTHEME_MARKETPLACES=()',
    ...['__tt_in', '__tt_offer', '__tt_offer_files', '__tt_complete_names', '__tt_completed'].map((name) =>
      shellFunction('ttheme.bash', name),
    ),
    'for COMP_LINE; do',
    '  COMP_POINT=${#COMP_LINE}',
    '  __tt_completed ttheme "${COMP_LINE##* }"',
    '  printf "%s " "${COMPREPLY[@]}"',
    '  echo',
    'done',
  ].join('\n')

  const ran = spawnSync('bash', ['-O', 'extglob', '-c', script, 'bash', ...lines], { encoding: 'utf8', cwd: '/dev' })
  assert.equal(ran.status, 0, ran.stderr)

  return ran.stdout.split('\n').map((line) => line.trim().split(' '))
}

test('bash completes every action, every flag and every choice of a flag that zsh does', { skip: oldBash }, () => {
  const verbs = VERB_SPECS.filter((verb) => !verb.hidden && verb.section !== 'setup')

  const asked = verbs.flatMap((verb) => {
    const actions = verb.actions?.map(([usage]) => usage.split(' ')[0] ?? '') ?? []

    return [
      ...(actions.length > 0 ? [{ lines: [`ttheme ${verb.name} `], wanted: actions }] : []),
      ...Object.entries(verb.flags ?? {}).flatMap(([flag, { choices = [] }]) => [
        {
          lines: ['', ...actions.flatMap((action) => [action, `${action} x`])].map((at) =>
            `ttheme ${verb.name} ${at} -`.replace('  ', ' '),
          ),
          wanted: [`--${flag}`],
        },
        ...(choices.length > 0 ? [{ lines: [`ttheme ${verb.name} --${flag} `], wanted: [...choices] }] : []),
      ]),
    ]
  })

  const answers = bashOffers(asked.flatMap(({ lines }) => lines))

  for (const { lines, wanted } of asked) {
    const offered = answers.splice(0, lines.length).flat()
    assert.deepEqual(
      wanted.filter((one) => !offered.includes(one)),
      [],
      lines[0],
    )
  }
})
