import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Fits } from '../core/terminals.ts'
import { ROOT } from '../root.ts'
import { homesOf } from '../store/paths.ts'
import { ghosttyPadding } from '../terminals/ghostty.ts'
import { cutOf, lawFrame, type Padding, stageOf } from './stage.ts'

function functionsOf(file: string, names: string[]): string {
  const layer = readFileSync(join(ROOT, 'shell', 'adapters', file), 'utf8')

  return names
    .map((name) => {
      const from = layer.indexOf(`${name}() {`)

      return layer.slice(from, layer.indexOf('\n}\n', from) + 2)
    })
    .join('\n')
}

test("a picture lands where the shell layer lays it, under each terminal's own fit", () => {
  const adapters = new Map<Fits | undefined, string>([
    [undefined, 'ghostty'],
    ['logo', 'kitty'],
    ['center', 'iterm2'],
  ])

  const paddings: (Padding | undefined)[] = [
    undefined,
    { left: 36, right: 36, top: 28, bottom: 28, balance: 1 },
    { left: 4, right: 4, top: 4, bottom: 4, balance: 0 },
    { left: 20, right: 10, top: 30, bottom: 6, balance: 2 },
  ]

  const lines: string[] = []
  const want: string[] = []

  for (const cell of [
    { w: 16, h: 34 },
    { w: 8, h: 16 },
  ]) {
    for (const [cols, rows] of [
      [179, 50],
      [80, 24],
      [40, 60],
    ] as const) {
      for (const padding of paddings) {
        for (const [iw, ih] of [
          [2560, 1550],
          [1000, 1500],
          [1600, 900],
        ] as const) {
          for (const [fits, adapter] of adapters) {
            for (const cover of [true, false]) {
              for (const at of [1, 5, 9]) {
                const stage = stageOf(cols, rows, cell, padding)
                const law = lawFrame(iw, ih, stage.box.w, stage.box.h, cover, at, fits)
                const picture = { x: stage.box.x + law.x, y: stage.box.y + law.y, w: law.w, h: law.h }
                const cut = cutOf(iw, ih, stage.box, picture, cell, stage.reaches)
                const pad = padding ?? { left: 0, right: 0, top: 0, bottom: 0, balance: 0 }

                lines.push(
                  [
                    cols,
                    rows,
                    cell.w,
                    cell.h,
                    padding ? 1 : 0,
                    pad.left,
                    pad.right,
                    pad.top,
                    pad.bottom,
                    pad.balance,
                    adapter,
                    iw,
                    ih,
                    cover ? 'cover' : 'contain',
                    at,
                  ].join(' '),
                )

                want.push(
                  [
                    stage.box.x,
                    stage.box.y,
                    stage.box.w,
                    stage.box.h,
                    law.w,
                    law.h,
                    law.x,
                    law.y,
                    ...(cut
                      ? [cut.col, cut.row, cut.cols, cut.rows, cut.X, cut.Y, cut.x, cut.y, cut.w, cut.h]
                      : ['none']),
                  ].join(' '),
                )
              }
            }
          }
        }
      }
    }
  }

  const layer = functionsOf('_bg.zsh', ['__tt_bg_frame', '__tt_bg_surface', '__tt_bg_law', '__tt_bg_place'])

  const loop = [
    'typeset -A TTHEME_FITS=(kitty logo iterm2 center)',
    'while read -r pw ph bgcw bgch bgrel l r t b bal TTHEME_ADAPTER iw ih fit at; do',
    '  bgpad="$l $r $t $b $bal"',
    '  __tt_bg_surface; sf=(${=REPLY})',
    '  __tt_bg_law $iw $ih $sf[3] $sf[4] $fit $at; lw=(${=REPLY})',
    '  if __tt_bg_place $iw $ih $sf $bgcw $bgch $(( sf[1] + lw[3] )) $(( sf[2] + lw[4] )) $lw[1] $lw[2] $bgrel; then',
    '    print -r -- "$sf $lw $REPLY"',
    '  else',
    '    print -r -- "$sf $lw none"',
    '  fi',
    'done',
  ].join('\n')

  const shell = spawnSync('zsh', ['-f', '-c', `${layer}\n${loop}`], {
    input: `${lines.join('\n')}\n`,
    encoding: 'utf8',
  })

  assert.equal(shell.stderr, '')
  assert.deepEqual(shell.stdout.trimEnd().split('\n'), want)
})

test("kitty's logo fills a wide stage's height, and iTerm2's fill keeps to the middle", () => {
  assert.deepEqual(lawFrame(1600, 900, 2000, 1000, true, 3, 'logo'), { w: 1777, h: 1000, x: 223, y: 0 })
  assert.deepEqual(lawFrame(1600, 900, 1000, 2000, false, 9, 'logo'), { w: 1000, h: 562, x: 0, y: 1438 })
  assert.deepEqual(lawFrame(2560, 1550, 2000, 1000, true, 3, 'center'), lawFrame(2560, 1550, 2000, 1000, true, 5))
})

test("Ghostty's padding is read through its config-file includes as the shell layer reads it", () => {
  const home = mkdtempSync(join(tmpdir(), 'ttheme-stage-'))
  const config = join(home, '.config', 'ghostty')
  mkdirSync(join(config, 'extra'), { recursive: true })
  mkdirSync(join(home, 'elsewhere'))

  writeFileSync(
    join(config, 'config'),
    [
      'font-size = 14',
      'window-padding-x = 4',
      'config-file = "?extra/pad.conf"',
      'config-file = ?"~/elsewhere/balance.conf"',
      'config-file = ?missing.conf',
    ].join('\n'),
  )

  writeFileSync(
    join(config, 'extra', 'pad.conf'),
    ['window-padding-x = 18', 'window-padding-y = 14,6', 'config-file = ../config'].join('\n'),
  )

  writeFileSync(join(home, 'elsewhere', 'balance.conf'), 'window-padding-balance = true\n')
  const cell = { w: 16, h: 34 }
  const padding = ghosttyPadding({ ...homesOf({}, home), home }, cell, 'linux')
  assert.deepEqual(padding, { left: 36, right: 36, top: 28, bottom: 12, balance: 1 })

  const cells = functionsOf('ghostty.zsh', ['__tt_bg_cells'])

  const shell = spawnSync(
    'zsh',
    [
      '-f',
      '-c',
      `${cells}\n__tt_ask() { REPLY=$'\\e_Gi=1,p=9;ENOPARENT\\e\\\\\\e[6;34;16t' }\nbgrel=0 bgpad=""\n__tt_bg_cells\nprint -r -- "$bgpad"`,
    ],
    { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: home, XDG_CONFIG_HOME: join(home, '.config') } },
  )

  assert.equal(shell.stderr, '')
  assert.equal(
    shell.stdout.trim(),
    `${padding.left} ${padding.right} ${padding.top} ${padding.bottom} ${padding.balance}`,
  )
})
