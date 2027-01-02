import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CONFIG_SETTINGS } from '../../store/wiring.ts'
import { HUB_SWITCH } from '../hub.ts'
import { type Effect, fieldsFor, type Name } from './fields.ts'
import { Config } from './model.ts'
import { panel } from './panel.ts'
import { configTopics } from './topics.ts'
import type { ConfigOptions } from './types.ts'

interface Saved {
  pairs: [Name, string][]
  effects: Effect[]
}

function config(file: Partial<Record<Name, string>> = {}, more: Partial<ConfigOptions> = {}) {
  const saves: Saved[] = []

  const model = new Config({
    modes: ['system', 'light', 'dark'],
    saved: (name) => file[name],
    path: '~/.config/ttheme/config.zsh',
    io: {
      save: (pairs, effects) => {
        saves.push({ pairs: [...pairs], effects: [...effects] })

        return Promise.resolve({ written: true })
      },
    },
    hub: 'config',
    color: false,
    ...more,
  })

  const press = (...keys: string[]) => {
    for (const key of keys) {
      model.key(key)
    }
  }

  const to = (name: Name) => {
    assert.ok(model.list.select(name), `${name} is listed`)
  }

  return { model, saves, press, to }
}

test('Config lists every setting config.zsh holds, whatever find offers on this platform', () => {
  assert.deepEqual(
    fieldsFor(['light', 'dark'])
      .map((field) => field.name)
      .toSorted(),
    Object.keys(CONFIG_SETTINGS).toSorted(),
  )
})

test('a change waits until enter saves it, with the work its setting needs', async () => {
  const { model, saves, press, to } = config()
  to('TTHEME_BG_BLUR')
  press('right', 'right')

  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '2')
  assert.equal(model.values.count(), 1)
  assert.equal(saves.length, 0)

  press('enter')
  await model.idle()

  assert.deepEqual(saves, [{ pairs: [['TTHEME_BG_BLUR', '2']], effects: ['redraw'] }])
  assert.equal(model.values.dirty(), false)
  model.stop()
})

test('ctrl+z puts a setting back and goes to it, even one already saved, and ctrl+y changes it again', async () => {
  const { model, press, to } = config()
  to('TTHEME_BG_BLUR')
  press('right', 'right', 'enter')
  await model.idle()
  to('TTHEME_MODE')
  press(' ')
  const mode = model.valueOf('TTHEME_MODE')
  press('undo', 'undo')
  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '0')
  assert.equal(model.focusedField()?.name, 'TTHEME_BG_BLUR')
  assert.equal(model.values.count(), 1)
  press('undo')
  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '0')
  assert.equal(model.notice, undefined)
  press('redo', 'ctrl-r')
  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '2')
  assert.equal(model.valueOf('TTHEME_MODE'), mode)
  model.stop()
})

test('ctrl+z shows a setting the filter hides', () => {
  const { model, press, to } = config()
  to('TTHEME_MODE')
  press(' ')
  press('b', 'l', 'u', 'r')
  assert.notEqual(model.focusedField()?.name, 'TTHEME_MODE')
  press('undo')
  assert.equal(model.focusedField()?.name, 'TTHEME_MODE')
  assert.equal(model.values.dirty(), false)
  model.stop()
})

test('stepping back to the saved value leaves nothing to save', () => {
  const { model, press, to } = config({ TTHEME_MODE: 'light' })
  to('TTHEME_MODE')
  press('right', 'left')

  assert.equal(model.values.dirty(), false)
  model.stop()
})

test('a choice stops at either end instead of wrapping, and space cycles', () => {
  const { model, press, to } = config()
  to('TTHEME_FX')
  press('left')
  assert.equal(model.valueOf('TTHEME_FX'), 'typewriter')

  press('right', 'right', 'right')
  assert.equal(model.valueOf('TTHEME_FX'), 'glitch')

  press(' ')
  assert.equal(model.valueOf('TTHEME_FX'), 'typewriter')
  model.stop()
})

test('a setting the shell sets shows its value and takes no change', () => {
  const { model, press, to } = config({}, { held: ['TTHEME_MOUSE'], env: { TTHEME_MOUSE: 'off' } })
  to('TTHEME_MOUSE')
  press('right', ' ')

  assert.equal(model.valueOf('TTHEME_MOUSE'), 'off')
  assert.equal(model.values.dirty(), false)
  model.stop()
})

test('a shell value never locks a setting the CLI reads from config.zsh alone', () => {
  const { model, press, to } = config(
    { TTHEME_BG_BLUR: '1' },
    { held: ['TTHEME_BG_BLUR'], env: { TTHEME_BG_BLUR: '3' } },
  )

  to('TTHEME_BG_BLUR')
  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '1')

  press('right')
  assert.equal(model.valueOf('TTHEME_BG_BLUR'), '2')
  model.stop()
})

test('one rating stays ticked, and a block with nothing ticked is written as none', () => {
  const { model, press, to } = config()
  to('TTHEME_FIND_RATING')
  press(' ')
  assert.equal(model.valueOf('TTHEME_FIND_RATING'), 'safe')

  press('right', ' ', 'left', ' ')
  assert.equal(model.valueOf('TTHEME_FIND_RATING'), 'questionable')

  to('TTHEME_FIND_BLOCK')
  press(' ', 'right', ' ')
  assert.equal(model.valueOf('TTHEME_FIND_BLOCK'), 'none')
  model.stop()
})

test('a number takes digits alone, and zero turns it off', () => {
  const { model, press, to } = config()
  to('TTHEME_FIND_MIN_SCORE')
  press('enter', '2', 'x', '5', '0', 'enter')
  assert.equal(model.valueOf('TTHEME_FIND_MIN_SCORE'), '250')

  press('enter', 'ctrl-u', '0', 'enter')
  assert.equal(model.valueOf('TTHEME_FIND_MIN_SCORE'), 'off')
  model.stop()
})

test('a number pasted into its field keeps the digits alone', () => {
  const { model, press, to } = config()
  to('TTHEME_FIND_MIN_SIZE')
  press('enter', 'ctrl-u')
  model.pasted('1200px')
  press('enter')

  assert.equal(model.valueOf('TTHEME_FIND_MIN_SIZE'), '1200')
  model.stop()
})

test('a host that is not a site=https://host pair stays in the field with the reason', () => {
  const { model, press, to } = config()
  to('TTHEME_FIND_HOSTS')
  press('enter', ...'danbooru=http://x'.split(''), 'enter')

  assert.ok(model.entry?.error)
  assert.equal(model.valueOf('TTHEME_FIND_HOSTS'), '')

  press('ctrl-u', ...'danbooru=https://mirror.test'.split(''), 'enter')
  assert.equal(model.entry, undefined)
  assert.equal(model.valueOf('TTHEME_FIND_HOSTS'), 'danbooru=https://mirror.test')
  model.stop()
})

test('a danbooru profile link is kept as its user number', () => {
  const { model, press, to } = config()
  to('TTHEME_FIND_DANBOORU_USER')
  press('enter', ...'https://danbooru.test/users/4242'.split(''), 'enter')

  assert.equal(model.valueOf('TTHEME_FIND_DANBOORU_USER'), '4242')
  model.stop()
})

test('typing filters by name or section and esc clears the filter before it leaves', () => {
  const { model, press } = config()
  press(...'blur'.split(''))

  assert.deepEqual(
    model.list.fields().map((field) => field.name),
    ['TTHEME_BG_BLUR'],
  )

  press('esc')
  assert.equal(model.list.fields().length, model.list.total())
  assert.equal(model.state, 'active')
  model.stop()
})

test('a space in the filter joins words instead of changing the setting under the cursor', () => {
  const { model, press } = config()
  press(...'tab color'.split(''))

  assert.equal(model.filter.value, 'tab color')
  assert.equal(model.values.dirty(), false)
  model.stop()
})

test('help saves every change even with the cursor on a number', async () => {
  const { model, saves, press, to } = config()
  to('TTHEME_MODE')
  press('left')
  to('TTHEME_FIND_MIN_SCORE')
  configTopics(model.topicsHost)
    .find((topic) => topic.group === 'Finish' && topic.keys === 'enter')
    ?.run?.()
  await model.idle()

  assert.equal(model.entry, undefined)
  assert.deepEqual(saves, [{ pairs: [['TTHEME_MODE', 'light']], effects: ['sync'] }])
  model.stop()
})

test('leaving with a change asks first, and no puts every change back', () => {
  const { model, saves, press, to } = config()
  to('TTHEME_SORT')
  press('right', 'tab')

  assert.equal(model.modal?.kind, 'leave')

  press('n')
  assert.equal(model.state, 'cancel')
  assert.equal(model.next(), HUB_SWITCH + 1)
  assert.equal(model.values.dirty(), false)
  assert.equal(saves.length, 0)
  model.stop()
})

test('yes saves before it leaves for the tab asked for', async () => {
  const { model, saves, press, to } = config()
  to('TTHEME_MODE')
  press('left', 'shift-tab', 'y')
  await model.ended

  assert.deepEqual(saves, [{ pairs: [['TTHEME_MODE', 'light']], effects: ['sync'] }])
  assert.equal(model.next(), HUB_SWITCH + 2)
  model.stop()
})

function presets(
  used: string[],
  switched: { written: boolean; note?: string } = { written: true },
): NonNullable<ConfigOptions['presets']> {
  return {
    rows: () => [
      { name: 'default', summary: 'dark' },
      { name: 'outside', summary: 'light' },
    ],
    check: () => undefined,
    use: (name) => {
      used.push(name)

      return Promise.resolve(switched)
    },
    drop: () => ({ written: true }),
  }
}

test('saving while New preset is picked but not named keeps the preset on and saves the rest', async () => {
  const used: string[] = []
  const { model, saves, press, to } = config({}, { presets: presets(used) })
  to('TTHEME_PRESET')
  press('right', 'right')
  assert.equal(model.valueOf('TTHEME_PRESET'), '+')

  to('TTHEME_MODE')
  press('left', 'enter')
  await model.idle()

  assert.deepEqual(saves, [{ pairs: [['TTHEME_MODE', 'light']], effects: ['sync'] }])
  assert.deepEqual(used, [])
  assert.equal(model.valueOf('TTHEME_PRESET'), 'default')
  assert.equal(model.values.dirty(), false)
  assert.equal(model.state, 'active')
  model.stop()
})

test('a preset that fails to switch keeps the settings saved before it as saved', async () => {
  const used: string[] = []
  const { model, saves, press, to } = config({}, { presets: presets(used, { written: false, note: 'no room' }) })
  to('TTHEME_MODE')
  press('left')
  to('TTHEME_PRESET')
  press('right', 'enter')
  await model.idle()

  assert.equal(saves.length, 1)
  assert.deepEqual(used, ['outside'])
  assert.deepEqual(model.values.pairs(), [['TTHEME_PRESET', 'outside']])
  assert.equal(model.notice?.tone, 'error')
  assert.equal(model.state, 'active')
  model.stop()
})

test('the arrows step off a typed preset name to its neighbors', () => {
  const { model, press, to } = config({}, { presets: presets([]) })
  to('TTHEME_PRESET')
  press('right', 'right', 'enter', ...'trip'.split(''), 'enter')
  assert.equal(model.valueOf('TTHEME_PRESET'), 'trip')

  press('right')
  assert.equal(model.valueOf('TTHEME_PRESET'), '+')

  press('enter', ...'trip'.split(''), 'enter', 'left')
  assert.equal(model.valueOf('TTHEME_PRESET'), 'outside')
  model.stop()
})

test('a preset name being typed shows in the panel at every width, with its error', () => {
  const { model, press, to } = config({}, { presets: { ...presets([]), check: () => 'not a name' } })
  to('TTHEME_PRESET')
  press('right', 'right', 'enter', ...'trip'.split(''))
  const field = model.focusedField()
  assert.ok(field)

  assert.ok(panel(model.shownOf(field), 60, 30, true).some((line) => line.includes('trip█')))

  press('enter')
  assert.ok(panel(model.shownOf(field), 60, 30, true).some((line) => line.includes('not a name')))
  model.stop()
})

test('the header and the saved note name the file a setting went to while a preset is on', async () => {
  const { model, press, to } = config(
    {},
    { presets: presets([]), presetPath: '~/.config/ttheme/presets/outside/config.zsh' },
  )

  to('TTHEME_MODE')
  assert.equal(model.fileOf(model.focusedField()), '~/.config/ttheme/presets/outside/config.zsh')

  to('TTHEME_SORT')
  assert.equal(model.fileOf(model.focusedField()), '~/.config/ttheme/config.zsh')

  press('right', 'enter')
  await model.idle()
  assert.ok(model.notice?.text.endsWith(' ~/.config/ttheme/config.zsh'))
  model.stop()
})
