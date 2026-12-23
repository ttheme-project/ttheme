import { TOUR_PAUSE, TOUR_PLAY, type TourArt, TourLine, TourPicture, TourThumb } from '@/components/feature-tour'
import { MODE_EVENT, otherOf } from '@/lib/mode'
import { html } from '@/lib/render'
import { paint, type Theme } from '@/lib/themes'
import {
  cameraOf,
  type Film,
  filmOf,
  linesOf,
  type Look,
  type Room,
  type Shot,
  thumbOf,
  TOUR_COLS,
  TOUR_EVENT,
  TOUR_PATH,
  TOUR_ROWS,
  TOUR_TAB,
  type TourData,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { fill, readJson, reducedMotion } from './dom'
import { mode } from './mode'

const NEAR = 640

const IN_VIEW = 0.6

const MIDDLE = '-55% 0px -45%'

const LINGER_MS = 400

const STAGE = matchMedia('(width >= 1180px)')

const HOVERS = matchMedia('(hover: hover)')

const TABS = '[data-tour-frame] input'

const SHARED = '[data-lead-field], [data-lead-edge="right"]'

const px = (value: string) => Number.parseFloat(value) || 0

class FeatureTour extends HTMLElement {
  #cast = new Map<string, Theme>()
  #arts: Record<string, TourArt> = {}
  #data: TourData | null = null
  #parts: HTMLElement[] = []
  #rows: HTMLElement[] = []
  #room: Room | null = null
  #home = TOUR_TAB
  #chapter = 0
  #film: Film | null = null
  #clock: Animation | null = null
  #holds = new Set(['away'])
  #timer = 0
  #frame = 0
  #touring = false
  #written = new Map<string, string>()
  #size: ResizeObserver | null = null
  #views: IntersectionObserver[] = []

  #click = ({ target }: MouseEvent) => {
    const pressed = (target as Element).closest(`[data-tour-play], [data-tour-go], ${TABS}`)

    if (pressed instanceof HTMLInputElement) this.#turn(pressed.value)
    else if (pressed?.hasAttribute('data-tour-play')) this.#hold('paused', !this.#holds.has('paused'))
    else if (pressed) this.#pick(this.#parts.findIndex((part) => part.contains(pressed)))
  }

  #meet = () => {
    for (const name of this.#cast.keys()) this.#pictureOf(name)
  }

  #hidden = () => this.#hold('hidden', document.hidden)

  #recut = () => {
    const at = this.#clock?.currentTime ?? 0

    this.#measure()
    this.#cue(this.#chapter)

    if (this.#clock) this.#clock.currentTime = at
    this.#roll()
  }

  #resized = () => {
    const { near } = this.#look

    this.#measure()

    if (near === this.#look.near) this.#paint()
    else this.#recut()
  }

  #roll = () => {
    this.#stop()
    this.#paint()

    if (this.#holds.size > 0) return
    const now = this.#now
    const next = this.#film?.shots.find(({ at }) => at > now)

    if (!next) return
    this.#timer = window.setTimeout(
      () => {
        this.#frame = requestAnimationFrame(this.#roll)
      },
      (next.at - now) * 1000,
    )
  }

  #ended = () => {
    this.#stop()
    this.#paint()

    if (this.#read) this.#timer = window.setTimeout(this.#ended, LINGER_MS)
    else this.#cue((this.#chapter + 1) % this.#parts.length)
  }

  connectedCallback() {
    this.#cast = new Map(readJson<Theme[]>(document.body, 'script[data-cast]').map((theme) => [theme.name, theme]))
    this.#arts = readJson<Record<string, TourArt>>(this, 'script[data-tour-arts]')
    this.#parts = this.#all('[data-tour-part]')
    this.#rows = this.#all('[data-tour-row]')
    this.addEventListener('click', this.#click)
    this.#one('[data-slot="window-tabs"]')?.addEventListener('pointerenter', this.#meet, { once: true })
    document.addEventListener('visibilitychange', this.#hidden)
    document.addEventListener(MODE_EVENT, this.#recut)
    STAGE.addEventListener('change', this.#recut)
    this.#hold('paused', reducedMotion())
    this.#hidden()
    this.#size = new ResizeObserver(this.#resized)
    const [frame, body] = [this.#one('[data-tour-frame]'), this.#one('[data-tour-body]')]

    this.#views = [
      new IntersectionObserver((entries) => this.#hold('away', (entries.at(-1)?.intersectionRatio ?? 0) < IN_VIEW), {
        threshold: IN_VIEW,
      }),
      new IntersectionObserver((entries) => this.#cross(entries.at(-1)?.isIntersecting ?? false), {
        rootMargin: MIDDLE,
      }),
    ]

    if (body) this.#size.observe(body)

    if (frame) this.#views[0]?.observe(frame)
    this.#views[1]?.observe(this)
    void document.fonts.ready.then(this.#resized)
    void this.#load()
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#click)
    this.#one('[data-slot="window-tabs"]')?.removeEventListener('pointerenter', this.#meet)
    document.removeEventListener('visibilitychange', this.#hidden)
    document.removeEventListener(MODE_EVENT, this.#recut)
    STAGE.removeEventListener('change', this.#recut)
    this.#size?.disconnect()

    for (const view of this.#views) view.disconnect()
    this.#stop()
    this.#clock?.cancel()
  }

  async #load() {
    const response = await fetch(TOUR_PATH)

    if (!response.ok) return
    this.#data = (await response.json()) as TourData
    this.#cue(this.#chapter)
  }

  get #look(): Look {
    return { home: this.#home, near: this.#room !== null && this.#room.width < NEAR, mode: mode() }
  }

  get #now(): number {
    return Number(this.#clock?.currentTime ?? 0) / 1000
  }

  get #read(): boolean {
    const at = HOVERS.matches ? ':is(:hover, :has(:focus-visible))' : ':has(:focus-visible)'

    return this.#parts[this.#chapter]?.matches(at) ?? false
  }

  #one(selector: string): HTMLElement | null {
    return this.querySelector<HTMLElement>(selector)
  }

  #all(selector: string): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(selector)]
  }

  #changed(name: string, value: string): boolean {
    if (this.#written.get(name) === value) return false
    this.#written.set(name, value)

    return true
  }

  #stop() {
    window.clearTimeout(this.#timer)
    cancelAnimationFrame(this.#frame)
  }

  #hold(reason: string, on: boolean) {
    if (on) this.#holds.add(reason)
    else this.#holds.delete(reason)
    const playing = !this.#holds.has('paused')

    this.toggleAttribute('data-playing', playing)
    this.#one('[data-tour-play]')?.setAttribute('aria-label', playing ? TOUR_PAUSE : TOUR_PLAY)
    this.#run()
  }

  #run() {
    if (this.#holds.size > 0) this.#clock?.pause()
    else {
      if (this.#clock?.playState === 'paused') this.#clock.play()
      this.#gather()
    }

    this.#roll()
  }

  #pick(chapter: number) {
    if (!reducedMotion()) this.#hold('paused', false)
    this.#cue(chapter)
  }

  #turn(home: string) {
    this.#home = home
    this.#pick(this.#chapter)
    const shots = this.#film?.shots ?? []
    const back = shots.findLastIndex(({ tab }) => tab !== home) + 1

    if (!this.#clock || back === 0 || reducedMotion()) return
    this.#clock.currentTime = (shots[back]?.at ?? 0) * 1000
    this.#roll()
  }

  #cue(chapter: number) {
    this.#chapter = chapter

    for (const [at, part] of this.#parts.entries()) {
      part.toggleAttribute('data-now', at === chapter)
      part.toggleAttribute('data-past', at < chapter)
      part.querySelector('[data-tour-go]')?.setAttribute('aria-expanded', String(at === chapter))
    }

    this.#clock?.cancel()

    if (!this.#data) return
    this.#film = filmOf(chapter, this.#data, this.#look)

    const clock = this.#parts[chapter]
      ?.querySelector('[data-tour-bar] > *')
      ?.animate(
        { translate: [STAGE.matches ? '0 -101%' : '-101% 0', '0 0'] },
        { duration: this.#film.lasts * 1000, fill: 'both' },
      )

    if (!clock) return
    clock.onfinish = this.#ended
    clock.pause()

    if (reducedMotion()) clock.currentTime = this.#film.lasts * 1000
    this.#clock = clock
    this.#run()
  }

  #cross(middle: boolean) {
    this.#touring = middle
    this.closest('[data-lead-stage]')?.toggleAttribute('data-touring', middle)
    this.dispatchEvent(new CustomEvent(TOUR_EVENT, { bubbles: true, detail: middle && STAGE.matches }))
    this.#paint()
  }

  #measure() {
    const camera = this.#one('[data-tour-camera]')
    const body = this.#one('[data-tour-body]')

    if (!camera || !body) return
    const { width, height } = getComputedStyle(camera)
    const says = this.#all('[data-tour-say]').map((say) => say.scrollHeight)

    this.#one('[data-tour-list]')?.style.setProperty('--say', `${Math.max(...says)}px`)
    this.#room = {
      width: body.clientWidth,
      height: body.clientHeight,
      cell: px(width) / TOUR_COLS,
      line: px(height) / TOUR_ROWS,
    }
  }

  #paint() {
    const now = this.#now + 0.001
    const shot = this.#film?.shots.findLast(({ at }) => at <= now)
    const [data, room] = [this.#data, this.#room]

    if (!shot || !data || !room) return
    const look = this.#look

    this.#wear(shot)
    this.#front(shot.tab)
    this.#print(shot, data, look)
    this.#picture(shot, thumbOf(data, shot, look))
    this.#aim(shot, room, look.near)
    this.#press(shot)
  }

  #wear({ worn, away }: Shot) {
    const frame = this.#one('[data-tour-frame]')
    const theme = this.#cast.get(worn)
    const field = theme && this.#touring && STAGE.matches ? paint(theme, (shade) => shade.cursor) : ''

    if (theme && this.#changed('worn', worn)) frame?.setAttribute('style', wearStyle(theme))

    if (away) frame?.setAttribute('data-window-mode', otherOf(mode()))
    else frame?.removeAttribute('data-window-mode')

    if (!this.#changed('field', field)) return

    for (const one of this.closest('[data-lead-stage]')?.querySelectorAll<HTMLElement>(SHARED) ?? []) {
      one.toggleAttribute('data-toured', true)
      one.style.setProperty('--tour-field', field)
    }
  }

  #front(name: string) {
    const tab = this.querySelector<HTMLInputElement>(`${TABS}[value="${name}"]`)

    if (tab && !tab.checked) tab.checked = true
  }

  #print(shot: Shot, data: TourData, look: Look) {
    for (const [row, line] of linesOf(data, shot, look).entries()) {
      const markup = html(<TourLine line={line} />)

      if (this.#changed(`row ${row}`, markup)) fill(this.#rows[row] ?? null, markup)
    }
  }

  #picture({ worn, art, frame }: Shot, thumb: ReturnType<typeof thumbOf>) {
    const layer = this.#one('[data-tour-art]')
    const own = this.#arts[worn]

    if (layer && this.#changed('art', String(art))) layer.style.opacity = String(art)

    if (art > 0 && this.#changed('hung', worn)) void this.#hang(worn)

    if (this.#changed('thumb', thumb ? frame : ''))
      fill(this.#one('[data-tour-pic]'), thumb && own ? html(<TourThumb thumb={thumb} art={own} />) : '')
  }

  async #hang(name: string) {
    const picture = this.#pictureOf(name)

    await picture
      ?.querySelector('img')
      ?.decode()
      .catch(() => {})

    if (this.#written.get('hung') !== name) return

    for (const one of this.#all('[data-tour-art] > *')) one.toggleAttribute('data-on', one === picture)
  }

  #pictureOf(name: string): HTMLElement | null {
    const layer = this.#one('[data-tour-art]')
    const kept = layer?.querySelector<HTMLElement>(`[data-name="${name}"]`)
    const [art, theme] = [this.#arts[name], this.#cast.get(name)]

    if (kept || !layer || !art || !theme) return kept ?? null
    const picture = document.createElement('span')

    picture.dataset.name = name
    picture.style.setProperty(
      '--cu',
      paint(theme, (shade) => shade.cursor),
    )
    picture.innerHTML = html(<TourPicture art={art} />)
    layer.append(picture)

    return picture
  }

  #gather() {
    const data = this.#data

    if (!data) return

    for (const at of [this.#chapter, this.#chapter + 1])
      for (const { art, worn } of filmOf(at, data, this.#look).shots) if (art > 0) this.#pictureOf(worn)
  }

  #aim(shot: Shot, room: Room, near: boolean) {
    const { x, y, scale, cut } = cameraOf(shot, room, near)
    const move = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${scale.toFixed(4)})`
    const camera = this.#one('[data-tour-camera]')
    const spot = this.#one('[data-tour-spot]')

    camera?.toggleAttribute('data-still', shot.shell)

    if (camera && this.#changed('camera', move)) camera.style.transform = move
    this.#one('[data-tour-body]')?.toggleAttribute('data-cut', cut)
    spot?.toggleAttribute('data-on', shot.spot !== null)

    if (shot.spot && this.#changed('spot', JSON.stringify(shot.spot)))
      for (const [side, cells] of Object.entries(shot.spot)) spot?.style.setProperty(`--${side}`, String(cells))
  }

  #press({ key, at }: Shot) {
    const holder = this.#one('[data-tour-cap]')
    const cap = holder?.firstElementChild ?? null

    holder?.toggleAttribute('data-on', key !== null)

    if (key === null || !this.#changed('pressed', `${this.#chapter} ${at}`)) return

    if (this.#changed('cap', key) && cap) cap.textContent = key

    if (!reducedMotion())
      cap?.animate({ scale: [0.88, 1] }, { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  }
}

customElements.define('feature-tour', FeatureTour)
