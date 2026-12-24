import { type Phrase, phrase } from '@/lib/phrase'
import type { Hex } from '../../src/core/color.ts'
import { say } from './dom'
import { bare, typing } from './keys'
import { colorsAt, colorsIn, readPicture } from './picture-colors'

interface Answers {
  opened(widest: Hex[]): boolean
  seen(here: Hex[]): void
  written(file: File): void
  failed(): void
}

const SLOW_MS = 250

const DRAG_MS = 600

const STEPS = new Map<string, readonly [number, number]>([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
])

const STEP = { fine: 0.01, coarse: 0.05 }

const within = (share: number) => Math.min(1, Math.max(0, share))

const carries = (event: DragEvent) => event.dataTransfer?.types.includes('Files') === true

const pictured = (event: DragEvent) => {
  const items = [...(event.dataTransfer?.items ?? [])]

  return items.length === 0 || items.some(({ type }) => type.startsWith('image/'))
}

const written = ({ name, type }: File) => type.startsWith('text/') || name.toLowerCase().endsWith('.toml')

export class PictureStart {
  #host: HTMLElement
  #answers: Answers
  #canvas: HTMLCanvasElement | null = null
  #turn = 0
  #slow = 0
  #dragging = 0
  #at = { x: 0.5, y: 0.5 }

  constructor(host: HTMLElement, answers: Answers) {
    this.#host = host
    this.#answers = answers
  }

  connect() {
    addEventListener('dragover', this.#over)
    addEventListener('drop', this.#drop)
    addEventListener('paste', this.#paste)
  }

  disconnect() {
    removeEventListener('dragover', this.#over)
    removeEventListener('drop', this.#drop)
    removeEventListener('paste', this.#paste)
    this.release()
  }

  async open(file: File) {
    this.hush()
    const turn = this.#turn
    this.#slow = window.setTimeout(() => this.#tell(phrase`Reading ${file.name}…`), SLOW_MS)
    const canvas = await readPicture(file).catch(() => null)

    if (turn !== this.#turn) return
    this.#tell(null)

    if (!canvas) return this.#fail(phrase`${file.name} does not open as a picture`)

    if (!this.#answers.opened(colorsIn(canvas))) return this.#fail(phrase`${file.name} has no color to take`)
    this.#show(canvas)
  }

  press(event: MouseEvent) {
    const canvas = this.#canvas

    if (!canvas) return

    if (event.detail > 0) {
      const box = canvas.getBoundingClientRect()
      this.#at = {
        x: within((event.clientX - box.left) / box.width),
        y: within((event.clientY - box.top) / box.height),
      }
    }

    const here = colorsAt(canvas, this.#at.x, this.#at.y)
    this.#mark(here[0])
    this.#answers.seen(here)
  }

  move(event: KeyboardEvent): boolean {
    const step = STEPS.get(event.key)

    if (!this.#canvas || !step || !bare(event)) return false
    const by = event.shiftKey ? STEP.coarse : STEP.fine
    this.#at = { x: within(this.#at.x + step[0] * by), y: within(this.#at.y + step[1] * by) }
    this.#mark(undefined)

    return true
  }

  hush() {
    this.#turn += 1
    this.#tell(null)
  }

  release() {
    const canvas = this.#canvas

    if (!canvas) return
    this.#canvas = null
    canvas.width = 0
    canvas.height = 0
    this.#find('[data-picture-mark]')?.toggleAttribute('hidden', true)
  }

  #find(selector: string): HTMLElement | null {
    return this.#host.querySelector<HTMLElement>(selector)
  }

  #show(canvas: HTMLCanvasElement) {
    const old = this.#find('[data-picture]')

    if (!old) return

    for (const { name, value } of old.attributes) if (!canvas.hasAttribute(name)) canvas.setAttribute(name, value)
    old.replaceWith(canvas)
    this.#canvas = canvas
    this.#at = { x: 0.5, y: 0.5 }
    this.#find('[data-picture-mark]')?.toggleAttribute('hidden', true)
  }

  #mark(color: Hex | undefined) {
    const mark = this.#find('[data-picture-mark]')

    if (!mark) return
    mark.toggleAttribute('hidden', false)
    mark.style.left = `${this.#at.x * 100}%`
    mark.style.top = `${this.#at.y * 100}%`
    mark.style.background = color ?? 'none'
  }

  #fail(why: Phrase) {
    this.#tell(why, true)
    this.#answers.failed()
  }

  #tell(words: Phrase | null, bad = false) {
    window.clearTimeout(this.#slow)
    const line = this.#find('[data-picture-problem]')

    if (!line) return
    line.toggleAttribute('hidden', words === null)
    line.toggleAttribute('data-bad', bad)

    if (words) say(line, words)
  }

  #drag(over: boolean) {
    window.clearTimeout(this.#dragging)
    this.#host.toggleAttribute('data-dropping', over)

    if (over) this.#dragging = window.setTimeout(() => this.#drag(false), DRAG_MS)
  }

  #over = (event: DragEvent) => {
    if (!carries(event)) return
    event.preventDefault()
    this.#host.dataset.carried = pictured(event) ? 'picture' : 'file'
    this.#drag(true)
  }

  #drop = (event: DragEvent) => {
    if (!carries(event)) return
    event.preventDefault()
    this.#drag(false)
    const file = event.dataTransfer?.files[0]

    if (!file) return

    if (written(file)) this.#answers.written(file)
    else void this.open(file)
  }

  #paste = (event: ClipboardEvent) => {
    const { clipboardData } = event
    const file = [...(clipboardData?.files ?? [])].find((one) => one.type.startsWith('image/'))

    if (!file || (typing(event.target) && clipboardData?.types.includes('text/plain'))) return
    event.preventDefault()
    void this.open(file)
  }
}
