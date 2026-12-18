import type { Readable } from 'node:stream'
import { Glide } from '../motion.ts'
import { Screen } from '../screen.ts'
import { ALT_SCREEN, HIDE_CURSOR, NO_WRAP, PASTES, pointing, type Terminal, within } from '../terminal.ts'
import { Config } from './model.ts'
import { type ConfigOptions, isSpot } from './types.ts'
import { drawConfig, tipsOf } from './view.ts'

const POINTER = pointing({ ...process.env, TTHEME_MOUSE: 'on' })

export class ConfigPanel {
  private readonly model: Config
  private readonly input: Readable | undefined

  constructor(opts: ConfigOptions) {
    this.model = new Config(opts)
    this.input = opts.input
  }

  run(): Promise<'cancel'> {
    const model = this.model
    const modes = [...(model.owns ? [ALT_SCREEN, HIDE_CURSOR, NO_WRAP] : []), PASTES, ...pointing()]
    const assume = model.owns ? [] : [HIDE_CURSOR, NO_WRAP]

    return within({ input: this.input, output: model.output, modes, assume }, async (terminal) => {
      model.list.glide = true
      let pointed = pointing().length > 0

      const repoint = (term: Terminal): void => {
        const want = model.pointing()

        if (want === pointed) {
          return
        }

        pointed = want

        for (const mode of POINTER) {
          if (want) {
            term.hold(mode)
          } else {
            term.drop(mode)
          }
        }
      }

      const glide = new Glide(
        () => [model.list.step(), model.slide?.step() === true].includes(true),
        () => model.request(),
      )

      const screen = new Screen({
        write: (text) => terminal.write(text),
        busy: () => model.busy !== undefined,
        view: () => {
          if (model.state !== 'active') {
            return undefined
          }

          const rows = model.rows()
          const { text, laid } = drawConfig(model, model.columns(), rows)
          const lines = text.split('\n')

          if (laid.hinted) {
            model.hint.unfold()
          }

          if (model.list.moving() || model.slide?.moving()) {
            glide.start()
          }

          return {
            lines: Array.from({ length: rows }, (_, row) => lines[row] ?? ''),
            ticking: model.ticking(),
            hovers: (target) =>
              (model.modal === undefined && model.entry === undefined && model.busy === undefined) ||
              !isSpot(target) ||
              !['setting', 'choice', 'hub', 'page'].includes(target.kind),
            tips: tipsOf(model),
            snapshot: () => model.describe(),
          }
        },
        beat: () => model.tick(),
      })

      model.request = () => screen.request()
      terminal.onHover((event) => screen.hover(event))
      terminal.onResize(() => {
        screen.reset()
        screen.request()
      })
      screen.now()

      try {
        return await Promise.race([
          terminal.loop(
            (event) => {
              if (event.kind === 'key') {
                model.key(event.key)
              } else if (event.kind === 'paste') {
                model.pasted(event.text)
              } else if (event.kind === 'mouse') {
                model.mouse(event, screen.point(event))
              }

              repoint(terminal)

              return model.state === 'active' ? undefined : model.state
            },
            () => screen.soon(),
          ),
          model.ended,
        ])
      } finally {
        glide.stop()
        screen.stop()
        model.request = () => {}

        model.stop()
      }
    })
  }

  next(): number | undefined {
    return this.model.next()
  }

  idle(): Promise<void> {
    return this.model.idle()
  }
}
