import { SITES } from '../../core/booru-sites.ts'
import * as say from '../../messages/tui/find.ts'
import type { Tone } from '../bar.ts'
import type { Paint } from './paint.ts'
import type { FinderView, Notice, Owns } from './types.ts'

const NOTICE = 4000

interface Host {
  view: Owns<FinderView>
  paint: Paint
}

export class Notices {
  private readonly view: Owns<FinderView>
  private readonly paint: Paint
  private readonly slowed = new Set<string>()
  private noticeTimer?: NodeJS.Timeout
  private peekTimer?: NodeJS.Timeout

  constructor(host: Host) {
    this.view = host.view
    this.paint = host.paint
  }

  notice(text: string, tone: Tone = 'warn', ms = NOTICE): void {
    const view = this.view
    const told = { text, tone }
    view.notice = told
    clearTimeout(this.noticeTimer)
    this.noticeTimer = setTimeout(() => {
      if (view.notice === told) {
        view.notice = undefined
        this.paint.draw()
      }
    }, ms)
    this.paint.draw()
  }

  tell(notice?: Notice): void {
    this.view.notice = notice
  }

  slow(key: string): void {
    if (this.slowed.has(key)) {
      return
    }

    this.slowed.add(key)
    const name = SITES.find((site) => site.key === key)?.name ?? key
    this.notice(say.slowToSend(name, this.view.order === 'fit'))
  }

  hint(text: string, ms = NOTICE): void {
    const view = this.view
    view.hint = text
    clearTimeout(this.peekTimer)
    this.peekTimer = setTimeout(() => {
      view.hint = undefined
      this.paint.draw()
    }, ms)
    this.paint.draw()
  }

  unhint(): void {
    clearTimeout(this.peekTimer)
    this.view.hint = undefined
  }

  stop(): void {
    clearTimeout(this.noticeTimer)
    clearTimeout(this.peekTimer)
  }
}
