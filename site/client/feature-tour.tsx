import { TOUR_PAUSE, TOUR_PLAY, type TourArt, TourLine, TourPicture, TourThumb } from '@/components/feature-tour'
import { MODE_EVENT, otherOf } from '@/lib/mode'
import { html } from '@/lib/render'
import type { Line } from '@/lib/terminal'
import { paint, type Theme } from '@/lib/themes'
import {
  type Box,
  cameraOf,
  type Film,
  filmOf,
  linesOf,
  type Look,
  momentAt,
  ringOf,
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
import { fadeFrom, fill, ghostOf, morph, readJson, reducedMotion, whenIdle } from './dom'
import { mode } from './mode'

const NEAR = 640

const IN_VIEW = 0.6

const MIDDLE = '-55% 0px -45%'

const MELT_MS = 400

const EASE = 'cubic-bezier(0.3, 0.7, 0.2, 1)'

const IDLE_MS = 1000

const STAGE = matchMedia('(width >= 1180px)')

const HOVERS = matchMedia('(hover: hover)')

const TABS = '[data-tour-frame] input'

const PRESSED = `[data-tour-play], [data-tour-go], [data-tour-tick], ${TABS}`

const COPYING = ':has(:focus-visible, [data-copied])'

const TEXTS = '[data-tour-body], [data-tour-say]'

const RELEASES = ['pointerup', 'pointercancel', 'contextmenu'] as const

const SHARED = '[data-lead-field], [data-lead-edge="right"]'

const px = (value: string) => Number.parseFloat(value) || 0

class FeatureTour extends HTMLElement {
  #cast = new Map<string, Theme>()
  #arts: Record<string, TourArt> = {}
  #data: TourData | null = null
  #parts: HTMLElement[] = []
  #ticks: HTMLElement[] = []
  #rows: HTMLElement[] = []
  #room: Room | null = null
  #home = TOUR_TAB
  #chapter = 0
  #film: Film | null = null
  #clock: Animation | null = null
  #holds = new Set(['away'])
  #timer = 0
  #frame = 0
  #melting = 0
  #leaving = 0
  #touring = false
  #written = new Map<string, string>()
  #found = new Map<string, HTMLElement>()
  #size: ResizeObserver | null = null
  #views: IntersectionObserver[] = []

  #press = ({ target, pointerType }: PointerEvent) => {
    const touched = target instanceof Element ? target.closest('[data-tour-frame], label, button') : null

    if (!touched?.hasAttribute('data-tour-frame')) return

    if (pointerType === 'mouse') this.#catch()
    else this.#hold('touched', true)
  }

  #release = ({ type }: Event) => {
    if (!this.#holds.has('touched')) return

    if (type !== 'pointercancel') this.#catch()
    this.#hold('touched', false)
  }

  #select = () => {
    if (this.#selected) this.#catch()
  }

  #click = ({ target }: MouseEvent) => {
    const pressed = (target as Element).closest<HTMLElement>(PRESSED)

    if (!pressed) return

    if (this.#selected) getSelection()?.removeAllRanges()

    if (pressed instanceof HTMLInputElement) this.#turn(pressed.value)
    else if (pressed.hasAttribute('data-tour-play')) this.#hold('paused', !this.#holds.has('paused'))
    else if (pressed.hasAttribute('data-tour-tick')) this.#pick(this.#ticks.indexOf(pressed))
    else this.#pick(this.#parts.findIndex((part) => part.contains(pressed)))
  }

  #hidden = () => this.#hold('hidden', document.hidden)

  #recut = () => {
    const at = this.#now

    this.#measure()
    this.#cue(this.#chapter, at)
  }

  #staged = () => {
    this.#cross(this.#touring)
    this.#recut()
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

  #ended = () => this.#cue(this.#copying ? this.#chapter : (this.#chapter + 1) % this.#parts.length)

  connectedCallback() {
    this.#cast = new Map(readJson<Theme[]>(document.body, 'script[data-cast]').map((theme) => [theme.name, theme]))
    this.#arts = readJson<Record<string, TourArt>>(this, 'script[data-tour-arts]')
    this.#parts = this.#all('[data-tour-part]')
    this.#ticks = this.#all('[data-tour-tick]')
    this.#rows = this.#all('[data-tour-row]')
    this.addEventListener('click', this.#click)
    this.addEventListener('pointerdown', this.#press)
    document.addEventListener('selectionchange', this.#select)

    for (const type of RELEASES) document.addEventListener(type, this.#release)
    document.addEventListener('visibilitychange', this.#hidden)
    document.addEventListener(MODE_EVENT, this.#recut)
    STAGE.addEventListener('change', this.#staged)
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

    for (const say of this.#all('[data-tour-say] > div')) this.#size.observe(say)

    if (frame) this.#views[0]?.observe(frame)
    this.#views[1]?.observe(this)
    void document.fonts.ready.then(this.#resized)
    void this.#load()
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#click)
    this.removeEventListener('pointerdown', this.#press)
    document.removeEventListener('selectionchange', this.#select)

    for (const type of RELEASES) document.removeEventListener(type, this.#release)
    document.removeEventListener('visibilitychange', this.#hidden)
    document.removeEventListener(MODE_EVENT, this.#recut)
    STAGE.removeEventListener('change', this.#staged)
    this.#size?.disconnect()

    for (const view of this.#views) view.disconnect()
    this.#stop()
    window.clearTimeout(this.#melting)
    window.clearTimeout(this.#leaving)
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

  get #selected(): boolean {
    const selection = getSelection()

    if (!selection || selection.isCollapsed) return false
    const range = selection.getRangeAt(0)

    return this.#all(TEXTS).some((text) => range.intersectsNode(text))
  }

  get #copying(): boolean {
    const command = this.#parts[this.#chapter]?.querySelector('[data-slot="command-row"]')

    return command?.matches(HOVERS.matches ? `:hover, ${COPYING}` : COPYING) ?? false
  }

  #one(selector: string): HTMLElement | null {
    const found = this.#found.get(selector) ?? this.querySelector<HTMLElement>(selector)

    if (found) this.#found.set(selector, found)

    return found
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

  #catch() {
    if (this.#holds.has('paused')) return
    this.#hold('paused', true)

    if (reducedMotion()) return
    const moved = STAGE.matches ? '[data-tour-dock]' : '[data-tour-play]'

    this.#one(moved)?.animate({ scale: [1, 1.06, 1] }, { duration: 360, easing: EASE })
  }

  #run() {
    if (this.#holds.size > 0) this.#clock?.pause()
    else {
      if (this.#clock?.playState === 'paused') this.#clock.play()

      if (this.#changed('met', 'all')) whenIdle(() => this.#meet(), IDLE_MS)
    }

    this.#roll()
  }

  #pick(chapter: number) {
    if (!reducedMotion()) this.#hold('paused', false)
    this.#cue(chapter)
  }

  #turn(home: string) {
    const share = this.#film ? this.#now / this.#film.lasts : 0

    this.#home = home

    if (!this.#data) return
    const film = filmOf(this.#chapter, this.#data, this.#look)
    const at = momentAt(film, share, home)

    this.#cue(this.#chapter, at)

    if (reducedMotion() || Math.abs(at / film.lasts - share) < 0.01) return
    const there = this.#holds.size > 0 ? at : Math.min(at + MELT_MS / 1000, film.lasts)

    this.#bar?.animate(
      { translate: [this.#filled(share), this.#filled(there / film.lasts)] },
      { duration: MELT_MS, easing: EASE },
    )
  }

  get #bar(): Element | null {
    return this.#ticks[this.#chapter]?.querySelector('[data-tour-bar] > *') ?? null
  }

  #filled(share: number): string {
    return `${((share - 1) * 101).toFixed(2)}% 0`
  }

  #cue(chapter: number, at = this.#holds.has('paused') && reducedMotion() ? Number.POSITIVE_INFINITY : 0) {
    this.#chapter = chapter

    for (const [nth, part] of this.#parts.entries()) {
      const tick = this.#ticks[nth]

      part.toggleAttribute('data-now', nth === chapter)
      part.querySelector('[data-tour-go]')?.setAttribute('aria-expanded', String(nth === chapter))
      tick?.toggleAttribute('data-now', nth === chapter)
      tick?.toggleAttribute('data-past', nth < chapter)
    }

    this.#clock?.cancel()

    if (!this.#data) return
    this.#film = filmOf(chapter, this.#data, this.#look)
    const duration = this.#film.lasts * 1000

    const clock = this.#bar?.animate({ translate: [this.#filled(0), this.#filled(1)] }, { duration, fill: 'both' })

    if (!clock) return
    clock.onfinish = this.#ended
    clock.pause()
    clock.currentTime = Math.min(at * 1000, this.#holds.has('paused') ? duration : duration - 1)
    this.#clock = clock
    this.#run()
  }

  #meet() {
    for (const name of this.#cast.keys()) this.#pictureOf(name)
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
    const says = this.#all('[data-tour-say] > div').map((say) => say.offsetHeight)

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
    const ghost = this.#leave(shot)
    const turned = this.#changed('tab', shot.tab)

    if (turned) this.#melt()
    this.#wear(shot)
    this.#front(shot.tab)
    this.#name(shot.title)
    this.#print(linesOf(data, shot, look), turned, ghost !== null)
    this.#picture(shot, thumbOf(data, shot, look))
    this.#aim(shot, room, look.near)
    const camera = this.#one('[data-tour-camera]')

    if (ghost && camera) fadeFrom(ghost, camera)
  }

  #leave({ shell }: Shot): HTMLElement | null {
    const camera = this.#one('[data-tour-camera]')
    const first = !this.#written.has('scene')

    if (!this.#changed('scene', shell ? `shell ${this.#chapter}` : 'hub') || first || reducedMotion()) return null

    return camera && ghostOf(camera)
  }

  #melt() {
    const frame = this.#one('[data-tour-frame]')

    frame?.toggleAttribute('data-turning', true)
    window.clearTimeout(this.#melting)
    this.#melting = window.setTimeout(() => frame?.toggleAttribute('data-turning', false), MELT_MS + 100)
  }

  #wear({ worn, away }: Shot) {
    const [frame, dock] = [this.#one('[data-tour-frame]'), this.#one('[data-tour-dock]')]
    const theme = this.#cast.get(worn)
    const field = theme && this.#touring && STAGE.matches ? paint(theme, (shade) => shade.cursor) : ''

    if (theme && this.#changed('worn', worn))
      for (const one of [frame, dock]) one?.setAttribute('style', wearStyle(theme))

    for (const one of [frame, dock])
      if (away && (one === frame || STAGE.matches)) one?.setAttribute('data-window-mode', otherOf(mode()))
      else one?.removeAttribute('data-window-mode')

    if (!this.#changed('field', field)) return
    const shared = [...(this.closest('[data-lead-stage]')?.querySelectorAll<HTMLElement>(SHARED) ?? [])]

    window.clearTimeout(this.#leaving)

    for (const one of shared) {
      one.toggleAttribute('data-toured', true)
      one.style.setProperty('--tour-field', field)
    }

    if (field === '')
      this.#leaving = window.setTimeout(() => {
        for (const one of shared) one.removeAttribute('data-toured')
      }, MELT_MS)
  }

  #front(name: string) {
    const tab = this.querySelector<HTMLInputElement>(`${TABS}[value="${name}"]`)

    if (tab && !tab.checked) tab.checked = true
  }

  #name(title: string) {
    const name = this.#one('[data-window-title]')

    if (name && this.#changed('title', title)) name.textContent = title
  }

  #print(lines: readonly Line[], turned: boolean, fading: boolean) {
    for (const [row, line] of lines.entries()) {
      const [node, markup] = [this.#rows[row], html(<TourLine line={line} />)]

      if (!node || !this.#changed(`row ${row}`, markup)) continue
      const blank = node.textContent.trim() === ''

      if (turned && !blank) morph(node, markup)
      else fill(node, markup)

      if (blank && !fading && !reducedMotion()) node.animate({ opacity: [0, 1] }, { duration: MELT_MS, easing: EASE })
    }
  }

  #picture({ worn, art, frame }: Shot, thumb: ReturnType<typeof thumbOf>) {
    const layer = this.#one('[data-tour-art]')
    const own = this.#arts[worn]

    if (layer && this.#changed('art', String(art))) layer.style.opacity = String(art)

    if (art > 0 && this.#changed('hung', worn)) void this.#hang(worn)

    if (this.#changed('thumb', thumb ? `${frame} ${thumb.join()}` : ''))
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
    const art = this.#arts[name]

    if (kept || !layer || !art) return kept ?? null
    const picture = document.createElement('span')

    picture.dataset.name = name
    picture.innerHTML = html(<TourPicture art={art} />)
    layer.append(picture)

    return picture
  }

  #aim(shot: Shot, room: Room, near: boolean) {
    const camera = cameraOf(shot, room, near)
    const { y, scale, cut } = camera
    const move = `translateY(${y.toFixed(1)}px) scale(${scale.toFixed(4)})`
    const screen = this.#one('[data-tour-camera]')
    const ring = shot.spot ? ringOf(shot.spot, camera, room) : this.#tabBox()

    screen?.toggleAttribute('data-still', shot.shell)

    if (screen && this.#changed('camera', move)) screen.style.transform = move
    this.#one('[data-tour-view]')?.toggleAttribute('data-cut', cut)
    this.#ring(ring, shot.spot !== null)
  }

  #tabBox(): Box {
    const tabs = this.#all('.window-tab')
    const at = tabs.findIndex((tab) => tab.querySelector(':checked'))
    const [tab, body] = [tabs[at], this.#one('[data-tour-body]')]

    if (!tab || !body) return { x: 0, y: 0, width: 0, height: 0 }
    const [{ left, top, width, height }, from] = [tab.getBoundingClientRect(), body.getBoundingClientRect()]
    const style = getComputedStyle(tab)
    const [y, grows] = [top - from.top, Number(style.getPropertyValue('--front-grow'))]

    if (grows === 0) return { x: left - from.left, y, width, height }
    const [start, end] = [tabs[0]?.getBoundingClientRect().left ?? 0, tabs.at(-1)?.getBoundingClientRect().right ?? 0]

    const least = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]
      .map(px)
      .reduce((sum, side) => sum + side)

    const share = (end - start - least * tabs.length) / (tabs.length - 1 + grows)

    return { x: start + at * (least + share) - from.left, y, width: least + share * grows, height }
  }

  #ring(ring: Box, dims: boolean) {
    const marks = this.#one('[data-tour-marks]')

    marks?.toggleAttribute('data-on', true)
    marks?.toggleAttribute('data-dims', dims)

    if (!this.#changed('ring', JSON.stringify(ring))) return

    for (const [side, size] of Object.entries(ring)) marks?.style.setProperty(`--${side}`, `${size.toFixed(1)}px`)
  }
}

customElements.define('feature-tour', FeatureTour)
