import { BASE } from '../core/slots.ts'
import {
  chromaMore,
  contrastDoes,
  topicGroups as g,
  legendWords,
  putBackDoes,
  putBackMore,
  topicWords as w,
} from '../messages/tui/editor-topics.ts'
import type { Legend, Topic } from './help.ts'
import type { Editing } from './palette-editor.ts'
import { MARKS } from './style.ts'

const BOX_KEYS = new Set(['n  N', 'f', 'u', 'ctrl+r', 'space'])

const BOX_LAYERS = new Set(['list', 'inspect', 'tune'])

export function editorBoxTopics(e: Editing): Topic[] {
  const quiet = e.options.help !== false && BOX_LAYERS.has(e.layer())

  return quiet ? editorTopics(e).filter((t) => BOX_KEYS.has(t.keys)) : []
}

export function editorTopics(e: Editing): Topic[] {
  const list = e.mode === 'list'
  const plain = e.base() === 'list'
  const tuning = e.mode === 'tune'
  const ansi = e.slot() >= BASE.length
  const others = (e.options.palettes ?? []).length > 0
  const roomy = list && e.roomy
  const when = (on: boolean, key: string) => (on ? { run: () => e.press(key) } : {})
  const close: Topic = { group: g.help, keys: '? / esc', ...w.closeHelp, run: () => {} }

  const leave = (on: boolean): Topic => ({
    group: g.finish,
    keys: 'esc / ctrl+c',
    ...w.leave,
    ...when(on, 'esc'),
  })

  const pictures: Topic[] = e.options.find
    ? [
        { group: g.picture, keys: 'p', ...w.findPicture, ...when(e.mode !== 'tune', 'p') },
        { group: g.picture, keys: 'b', ...w.showPicture, ...when(list, 'b') },
        { group: g.picture, keys: 'ctrl+v', ...w.pastePicture },
      ]
    : []

  if (e.mode === 'seeds') {
    return [
      { group: g.seeds, keys: '↑↓', ...w.seedChoose },
      { group: g.seeds, keys: '←→', ...w.seedStep },
      { group: g.seeds, keys: 'shift+←→', ...w.seedBig },
      { group: g.seeds, keys: 'home  end', ...w.seedEnds },
      { group: g.seeds, keys: 'enter', ...w.seedKeep, ...when(true, 'enter') },
      { group: g.seeds, keys: 'o', ...w.seedOther, ...when(others, 'o') },
      ...pictures,
      leave(true),
      close,
    ]
  }

  return [
    { group: g.move, keys: '↑↓', ...w.moveColors },
    { group: g.move, keys: '←→', ...w.moveSide },
    { group: g.move, keys: 'home  end', ...w.moveEnds },
    { group: g.move, keys: 'pgup  pgdn', ...w.moveGroup },
    { group: g.contrast, keys: 'n  N', ...w.nextMiss, ...when(list && e.misses().size > 0, 'n') },
    { group: g.contrast, keys: 'f', ...w.fix, ...when(list, 'f') },
    { group: g.tune, keys: 'enter / tab', ...w.openPicker, ...when(plain, 'enter') },
    { group: g.tune, keys: '↑↓', ...w.lightness },
    { group: g.tune, keys: '←→', ...w.chroma, more: chromaMore(MARKS.off) },
    { group: g.tune, keys: 'shift+←→ / , .', ...w.hue },
    { group: g.tune, keys: 'pgup  pgdn', ...w.lightnessBig },
    { group: g.tune, keys: 'home  end  0-9', ...w.jump },
    {
      group: g.tune,
      keys: 'tab',
      does: contrastDoes(MARKS.contrast),
      ...w.contrast,
      ...when(tuning, 'tab'),
    },
    { group: g.tune, keys: 'a', ...w.scope, ...when(tuning && ansi, 'a') },
    { group: g.tune, keys: 'enter', ...w.keep, ...when(tuning, 'enter') },
    { group: g.tune, keys: 'esc', ...w.cancel, ...when(tuning && !e.compare, 'esc') },
    { group: g.edit, keys: 'u', ...w.undo, ...when(list || tuning, 'u') },
    { group: g.edit, keys: 'ctrl+r', ...w.redo, ...when(list || tuning, 'ctrl-r') },
    { group: g.edit, keys: 'c', ...w.copy },
    { group: g.edit, keys: 'v', ...w.paste },
    { group: g.edit, keys: 'r', does: putBackDoes(e.based()), more: putBackMore(e.roomy, MARKS.off) },
    { group: g.edit, keys: 'R', ...w.resetAll },
    { group: g.edit, keys: '#', ...w.type, ...when(true, '#') },
    { group: g.edit, keys: '[  ]', ...w.versions, ...when(list && e.kept().length > 0, '[') },
    { group: g.link, keys: 'l', ...w.link, ...when(ansi, 'l') },
    { group: g.link, keys: '=', ...w.snap },
    { group: g.view, keys: 'g', ...w.relations, ...when(true, 'g') },
    { group: g.view, keys: 'shift+←→', ...w.sampleTab },
    { group: g.view, keys: 'w', ...w.dim, ...when(roomy, 'w') },
    { group: g.view, keys: 'i', ...w.inspect, ...when(roomy && plain, 'i') },
    { group: g.view, keys: 'm', ...w.changedOnly, ...when(roomy, 'm') },
    { group: g.view, keys: 'space', ...w.compare, ...when(true, ' ') },
    ...(e.tone
      ? []
      : [
          { group: g.palette, keys: 'o', ...w.takePalette, ...when(list && others, 'o') },
          { group: g.palette, keys: 'I', ...w.importColors, ...when(roomy, 'I') },
        ]),
    ...(e.options.exports ? [{ group: g.palette, keys: 'x', ...w.exportColors, ...when(roomy, 'x') }] : []),
    ...pictures,
    { group: g.finish, keys: 's', ...w.apply, ...when(true, 's') },
    leave(plain && !e.compare),
    close,
  ]
}

export function editorLegend(e: Editing): Legend {
  if (e.mode === 'seeds') {
    return []
  }

  return [
    [MARKS.miss, legendWords.miss],
    [MARKS.on, legendWords.on],
    [MARKS.linked, legendWords.linked],
    [MARKS.off, legendWords.off],
    [MARKS.contrast, legendWords.contrast],
  ]
}
