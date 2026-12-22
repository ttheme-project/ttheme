import { need } from '../../core/need.ts'
import { cells } from '../../core/text.ts'
import { editorWords as words, pictureCount, smallWords, tooSmall } from '../../messages/tui/editor-screen.ts'
import { WIPE } from '../../terminals/graphics.ts'
import { colorQuery, SLOT_CODES, slotColors } from '../../terminals/osc.ts'
import { CLEAR } from '../../terminals/terminal.ts'
import { fit, spread } from '../ansi.ts'
import { copyText } from '../clip.ts'
import { type Start, typedDrop } from '../find/attach.ts'
import { overlay } from '../help.ts'
import { capped } from '../keycaps.ts'
import { type Cell, CELL_QUERY, CellProbe, PIXEL_QUERY, PixelProbe } from '../keys.ts'
import { buttonOf, contrastOf, hintOf } from '../parts.ts'
import { Screen } from '../screen.ts'
import { grounded, MARKS, painter, surfaceOf } from '../style.ts'
import { ALT_SCREEN, HIDE_CURSOR, NO_WRAP, PASTES, pointing, within } from '../terminal.ts'
import { cover, keyZone } from '../zones.ts'
import type { Chart, Drawn, PickerLayer } from './art.ts'
import type { Backdrop } from './backdrop.ts'
import { renderBuilder } from './builder.ts'
import { detailPane, openPane, seedPane, seedSide, slotPane } from './classic.ts'
import { footer } from './footer.ts'
import { type Editing, PaletteEditor } from './model.ts'
import { editorTips, gateMisses, isEditorSpot, LEFT, quitDialog, quitSpan } from './paint.ts'
import { pointEditor, reaches } from './pointer.ts'
import { moved } from './relations.ts'
import { type Look, pictureArea } from './stage.ts'
import type { Edited, EditorOptions } from './types.ts'

const MIN_COLS = 80
const MIN_ROWS = 24

export function renderEditor(e: Editing, cols: number, rows: number, color: boolean, look: Look = {}): string[] {
  return drawEditor(e, cols, rows, color, look).lines
}

export function drawEditor(e: Editing, cols: number, rows: number, color: boolean, look: Look = {}): Drawn {
  const drawn = drawFrame(e, cols, rows, color, look)

  if (cols < MIN_COLS || rows < MIN_ROWS) {
    return drawn
  }

  const p = painter(color)
  const ground = (drawn.mock || drawn.charts) && look.chrome?.[0] ? p.bg(look.chrome[0]) : ''
  const solid = (box: string[]) => (ground ? box.map((line) => grounded(line, ground)) : box)

  const modal = e.modal

  if (modal?.kind === 'help') {
    const box = modal.help.box(p, cols, rows - 1)

    return {
      ...drawn,
      lines: overlay(drawn.lines, solid(box.lines), cols, rows, 1),
      art: undefined,
      helpTop: box.top,
    }
  }

  if (modal?.kind !== 'quit') {
    return drawn
  }

  const dialog = solid(quitDialog(p, e, modal.focus, cols, e.slides.thumb('quit', quitSpan(modal.focus))))
  const col = Math.floor((cols - cells(need(dialog[0], 'the first row of the dialog'))) / 2)
  const top = Math.max(0, Math.floor((drawn.lines.length - dialog.length) / 2))

  const lines = drawn.lines.map((line, i) => {
    const part = dialog[i - top]

    return part === undefined ? line : cover(line, col, part)
  })

  return { ...drawn, lines }
}

function drawFrame(e: Editing, cols: number, rows: number, color: boolean, look: Look): Drawn {
  const p = painter(color)

  if (cols < MIN_COLS || rows < MIN_ROWS) {
    const small = [
      p.bold(words.title),
      tooSmall(MIN_COLS, MIN_ROWS, cols, rows),
      e.modal?.kind === 'quit'
        ? `${smallWords.question}   ${[hintOf(p, 'y', smallWords.apply), hintOf(p, 'n', smallWords.discard), hintOf(p, 'esc', smallWords.keep)].join('   ')}`
        : p.dim(capped(smallWords.cancel)),
    ]

    return { lines: Array.from({ length: rows }, (_, i) => fit(small[i] ?? '', cols)), art: undefined }
  }

  const picking = e.modal?.kind === 'open' ? e.modal : undefined

  if (!picking && e.mode !== 'seeds' && e.view === 'slot') {
    const built = renderBuilder(e, cols, rows, color, look)

    if (built) {
      return { ...built, lines: [...built.lines, footer(p, e, cols)] }
    }
  }

  const failing = gateMisses(e)
  const gate = `${failing === 0 ? MARKS.ok : MARKS.miss} ${contrastOf(failing)}`
  const shown = pictureCount(MARKS.pictures, e.pictures)
  const shelf = e.pictures > 0 ? p.dim(`${shown}   `) : ''
  const reset = e.resettable() ? `${keyZone('R', buttonOf(p, words.reset, 'idle'))}   ` : ''
  const state = `${e.dirty() ? `${p.warn(MARKS.on)} ${words.unsaved}   ` : ''}${reset}${shelf}${failing === 0 ? p.ok(gate) : p.dim(gate)}`
  const title = `${p.accent(MARKS.current)} ${p.bold(e.options.title)}  ${p.dim(e.options.name)}`
  const height = rows - 4
  const ink = color && look.art === true ? look.chrome?.[1] : undefined
  let body: string[]
  let charts: Chart[] = []

  if (picking) {
    body = openPane(p, e, picking, cols, height)
  } else {
    const right = cols - LEFT - 2
    const left = e.mode === 'seeds' ? seedPane(p, e, height) : slotPane(p, e, height, LEFT - 1)

    const side =
      e.mode === 'seeds' ? { lines: seedSide(p, e, right, height), charts: [] } : detailPane(p, e, right, height, ink)

    charts = moved(side.charts, 2, LEFT + 2)
    body = Array.from(
      { length: height },
      (_, i) => `${fit(left[i] ?? '', LEFT)}${p.dim('│')} ${fit(side.lines[i] ?? '', right)}`,
    )
  }

  const lines = [
    spread(title, state, cols),
    '',
    ...Array.from({ length: height }, (_, i) => fit(body[i] ?? '', cols)),
    '',
    footer(p, e, cols),
  ]

  return charts.length > 0 ? { lines, art: undefined, charts } : { lines, art: undefined }
}

interface Surface {
  backdrop?: Backdrop
  layer?: PickerLayer
  color: boolean
  hosted?: true
}

const MODES = [ALT_SCREEN, HIDE_CURSOR, NO_WRAP, PASTES]

export async function runEditor(options: EditorOptions, surface: Surface): Promise<Edited | undefined> {
  const editor = new PaletteEditor(options)
  const backdrop = surface.backdrop
  const layer = surface.layer
  const burst = (typed: string) => editor.modal?.kind !== 'type' && typedDrop(typed)

  const terminalOptions = surface.hosted
    ? { modes: [PASTES, ...pointing()], assume: [HIDE_CURSOR, NO_WRAP], burst }
    : { modes: [...MODES, ...pointing()], burst }

  return within(terminalOptions, async (terminal) => {
    editor.viewport(terminal.cols, terminal.rows)
    let away = false
    let over = false
    const own = new Map<string, string>()
    const pixels = new PixelProbe()
    const sizes = new CellProbe()
    let measured: Cell | undefined

    const seen = await terminal.ask(
      `${colorQuery(SLOT_CODES, '')}${backdrop || layer ? CELL_QUERY : ''}${pointing().length > 0 ? PIXEL_QUERY : ''}\x1b[c`,
      (event) => {
        if (event.kind === 'color') {
          own.set(event.code, event.value)

          return undefined
        }

        measured = sizes.see(event)

        return pixels.see(event)
      },
      1000,
    )

    if (seen?.cell) {
      terminal.pixels(seen.cell)
    }

    const answered = slotColors(own)
    const chrome = answered.map((hex, slot) => hex ?? need(editor.start[slot], 'the start color of a slot'))
    const ground = need(chrome[0], 'the background of the chrome')
    const ink = need(chrome[1], 'the foreground of the chrome')

    if (!answered[3]) {
      chrome[3] = surfaceOf(ground, ink, 'selection')
    }

    const screen = new Screen({
      write: (text) => terminal.write(text),
      view: () => {
        if (away) {
          return undefined
        }

        const { lines, art, mock, charts, helpTop } = drawEditor(editor, terminal.cols, terminal.rows, surface.color, {
          behind: editor.pic && backdrop?.laid === true,
          art: layer?.ready === true,
          mock: layer?.ready === true,
          chrome,
        })

        if (helpTop !== undefined && editor.modal?.kind === 'help') {
          editor.modal.help.scrolled(helpTop)
        }

        return {
          lines,
          hovers: (target) => reaches(editor, isEditorSpot(target) ? target : undefined),
          tips: editorTips(painter(surface.color), editor),
          moving: editor.slides.moving(),
          snapshot: () => editor.describe(),
          after: () =>
            `${
              (editor.pic
                ? backdrop?.draw(
                    editor.shown(),
                    terminal.cols,
                    terminal.rows,
                    pictureArea(terminal.cols, terminal.rows),
                  )
                : backdrop?.clear()) ?? ''
            }${layer?.draw(art, mock, charts) ?? ''}`,
        }
      },
    })

    const changed = (keyed = false) => {
      if (keyed) {
        screen.soon()
      } else {
        screen.request()
      }
    }

    const visit = async (start: Start | undefined) => {
      const find = options.find

      if (!find) {
        return
      }

      away = true
      terminal.write(`${backdrop?.clear() ?? ''}${layer?.clear() ?? ''}`)

      try {
        editor.found(await find(editor.edited(), start))
      } catch (error) {
        editor.say(error instanceof Error ? error.message : String(error), 'error')
      }

      if (over) {
        terminal.write(`${WIPE}${CLEAR}`)

        return
      }

      away = false
      backdrop?.load()
      screen.reset(`${WIPE}${CLEAR}`)
      changed()
    }

    terminal.write(CLEAR)
    terminal.onHover((event) => screen.hover(event))
    terminal.onResize(() => {
      editor.viewport(terminal.cols, terminal.rows)
      backdrop?.resized()
      layer?.resized()
      screen.reset(CLEAR)
      screen.request()
    })

    if (backdrop) {
      backdrop.load()
      backdrop.ready = () => screen.request()
    }

    if (measured) {
      backdrop?.measured(measured)
      layer?.measured(measured)
    } else if (backdrop || layer) {
      const probe = new CellProbe()
      void terminal
        .ask(CELL_QUERY, (event) => probe.see(event), 1000, false)
        .then((cell) => {
          if (cell) {
            backdrop?.measured(cell)
            layer?.measured(cell)
          }

          screen.request()
        })
    }

    changed()

    try {
      const { edited } = await terminal.loop(
        (event): { edited: Edited | undefined } | undefined => {
          if (away) {
            return undefined
          }

          if (event.kind === 'paste') {
            editor.paste(event.text)
          } else if (event.kind === 'key') {
            editor.press(event.key)
          } else if (event.kind === 'mouse') {
            pointEditor(editor, screen.point(event), event)
          }

          const copied = editor.takeCopied()

          if (copied) {
            void copyText(copied.text, terminal).then((how) => {
              if (!over) {
                editor.copiedAs(copied, how)
                screen.request()
              }
            })
          }

          if (editor.result) {
            return { edited: editor.result === 'applied' ? editor.edited() : undefined }
          }

          const wants = editor.takeWants()

          if (wants) {
            void visit(wants.start)
          }

          return undefined
        },
        () => {
          if (!away) {
            changed(true)
          }
        },
      )

      return edited
    } finally {
      over = true
      screen.stop()
      terminal.write(`${backdrop?.close() ?? ''}${layer?.clear() ?? ''}`)
    }
  })
}
