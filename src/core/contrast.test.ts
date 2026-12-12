import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadBuiltin, loadCommons, OFFICIAL_FIXTURE } from '../cli/build.ts'
import { contrast, luminance } from './color.ts'
import { check } from './contrast.ts'

const themes = loadBuiltin(OFFICIAL_FIXTURE, loadCommons())

test('color math matches known WCAG values', () => {
  assert.equal(luminance('#000000'), 0)
  assert.equal(luminance('#ffffff'), 1)
  assert.equal(Math.round(contrast('#ffffff', '#000000')), 21)
  assert.equal(contrast('#0e2124', '#39c5bb'), contrast('#39c5bb', '#0e2124'))
})

test('an accent outside its ANSI role fails', () => {
  const [theme] = themes
  assert.ok(theme)
  const ansi = [...theme.ansi]
  ansi[1] = theme.ansi[2] as string

  assert.equal(check({ ...theme, ansi }).filter((v) => v.rule === 'ansi-role').length, 1)
})
