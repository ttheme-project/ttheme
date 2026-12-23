import { type TourArt, TourCap, TourLine, TourPicture, TourThumb } from '@/components/feature-tour'
import { WindowTabs } from '@/components/tab-window'
import { html } from '@/lib/render'
import { paint, type Theme } from '@/lib/themes'
import {
  cameraOf,
  frameAt,
  type Room,
  type Scene,
  sceneAt,
  shownLine,
  STORY,
  type Tab,
  TOUR_COLS,
  TOUR_EVENT,
  TOUR_PATH,
  TOUR_ROWS,
  TOUR_TABS,
  type TourData,
  type TourFrame,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { fill, morph, readJson, reducedMotion, whenIdle } from './dom'

const PHONE = 560

const ARRIVED = 0.52

const LEFT = 0.62

const IDLE_MS = 500

const STAGE = matchMedia('(width >= 1180px)')

const OWN = '[data-tour-field], [data-lead-edge]'

const SHARED = '[data-lead-field], [data-lead-edge="right"]:not(feature-tour *)'

const px = (value: string) => Number.parseFloat(value) || 0

class FeatureTour extends HTMLElement {
  #cast = new Map<string, Theme>()
  #arts: Record<string, TourArt> = {}
  #data: TourData | null = null
  #parts: HTMLElement[] = []
  #rows: HTMLElement[] = []
  #marks: [top: number, height: number][] = []
  #room: Room | null = null
  #reads = 0.5
  #at: [chapter: number, along: number] = [0, 0]
  #touring = false
  #close = false
  #tick = 0
  #written = new Map<string, string>()
  #drawn = new Map<string, string>()
  #view: IntersectionObserver | null = null
  #size: ResizeObserver | null = null

  #scrolled = () => {
    if (this.#close) this.#follow()
  }

  #resized = () => {
    this.#measure()
    this.#follow()
  }

  #paint = () => {
    this.#tick = 0
    const [chapter, along] = this.#at

    for (const [at, part] of this.#parts.entries()) part.toggleAttribute('data-now', at === chapter)

    const [room, near] = [this.#room, this.#near]
    const scene = this.#data && sceneAt(chapter, along, this.#data, near)
    const frame = scene && this.#data && frameAt(this.#data, scene.frame, near)

    if (!scene || !frame || !room) return
    const palette = scene.tabs.at(-1)?.palette ?? null

    this.#wear(palette)
    this.#tint(palette)
    this.#title(scene.tabs)
    this.#type(scene, frame)
    this.#picture(scene, frame)
    this.#look(scene, room, near)
    this.#press(scene)
    this.#prepare(chapter)
  }

  connectedCallback() {
    this.#cast = new Map(readJson<Theme[]>(document.body, 'script[data-cast]').map((theme) => [theme.name, theme]))
    this.#arts = readJson<Record<string, TourArt>>(this, 'script[data-tour-arts]')
    this.#parts = this.#all('[data-tour-part]')
    this.#rows = this.#all('[data-tour-row]')
    this.dataset.live = ''
    window.addEventListener('scroll', this.#scrolled, { capture: true, passive: true })
    this.#size = new ResizeObserver(this.#resized)
    this.#size.observe(this)
    this.#view = new IntersectionObserver(
      (entries) => {
        this.#close = entries.at(-1)?.isIntersecting ?? false
        this.#follow()
      },
      { rootMargin: '50% 0px' },
    )
    this.#view.observe(this)
    void document.fonts.ready.then(this.#resized)
    void this.#load()
  }

  disconnectedCallback() {
    window.removeEventListener('scroll', this.#scrolled, { capture: true })
    this.#size?.disconnect()
    this.#view?.disconnect()
    cancelAnimationFrame(this.#tick)
    this.#tick = 0
  }

  async #load() {
    const response = await fetch(TOUR_PATH)

    if (!response.ok) return
    this.#data = (await response.json()) as TourData
    this.#follow()
    this.#warm(Object.keys(this.#data.frames))
  }

  #warm([name, ...rest]: readonly string[]) {
    if (name === undefined) return

    whenIdle(() => {
      const frame = this.#data && frameAt(this.#data, name, this.#near)

      if (!frame) return

      for (let row = 0; row < TOUR_ROWS; row++)
        this.#line({ frame: name, rows: TOUR_ROWS + 1, typed: null, turn: null }, frame, row)

      this.#warm(rest)
    }, IDLE_MS)
  }

  get #near(): boolean {
    return this.#room !== null && this.#room.width < PHONE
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

  #measure() {
    const from = this.getBoundingClientRect().top
    const camera = this.#one('[data-tour-camera]')
    const body = this.#one('[data-tour-body]')

    this.#reads = px(getComputedStyle(this).getPropertyValue('--reads')) || 0.5
    this.#marks = this.#parts.map((part) => {
      const { top, height } = part.getBoundingClientRect()

      return [top - from, height]
    })

    if (!camera || !body) return
    const { width, height } = getComputedStyle(camera)

    this.#room = {
      width: body.clientWidth,
      height: body.clientHeight,
      cell: px(width) / TOUR_COLS,
      line: px(height) / TOUR_ROWS,
    }
  }

  #follow() {
    const { top, bottom } = this.getBoundingClientRect()
    const height = window.innerHeight
    const at = height * this.#reads - top

    const chapter = Math.max(
      0,
      this.#marks.findLastIndex(([from]) => from <= at),
    )

    const [from, tall] = this.#marks[chapter] ?? [0, 1]

    this.#at = [chapter, Math.min(0.9999, Math.max(0, (at - from) / tall))]
    this.#touring = STAGE.matches && top < height * ARRIVED && bottom > height * LEFT
    this.#tick ||= requestAnimationFrame(this.#paint)
  }

  #wear(palette: string | null) {
    if (!this.#changed('wear', String(palette))) return
    const theme = palette === null ? undefined : this.#cast.get(palette)
    const frame = this.#one('[data-tour-frame]')

    if (theme) frame?.setAttribute('style', wearStyle(theme))
    else frame?.removeAttribute('style')
  }

  #tint(palette: string | null) {
    const stage = this.closest('[data-lead-stage]')
    const theme = palette === null ? undefined : this.#cast.get(palette)
    const color = theme ? paint(theme, (shade) => shade.cursor) : ''
    const shared = this.#touring ? color : ''

    if (this.#changed('own', color)) for (const field of this.#all(OWN)) field.style.setProperty('--tour-field', color)

    if (this.#changed('shared', shared))
      for (const field of stage?.querySelectorAll<HTMLElement>(SHARED) ?? []) {
        field.toggleAttribute('data-toured', true)
        field.style.setProperty('--tour-field', shared)
      }

    if (!this.#changed('touring', String(this.#touring))) return
    stage?.toggleAttribute('data-touring', this.#touring)
    this.dispatchEvent(new CustomEvent(TOUR_EVENT, { bubbles: true, detail: this.#touring }))
  }

  #title(tabs: readonly Tab[]) {
    if (!this.#changed('tabs', JSON.stringify(tabs))) return

    morph(
      this.#one('[data-tour-tabs]'),
      html(
        <WindowTabs
          tabs={tabs.map(({ title, palette }) => ({ title, theme: this.#cast.get(palette ?? '') }))}
          active={tabs.length - 1}
          room={TOUR_TABS}
        />,
      ),
    )
  }

  #line(scene: Pick<Scene, 'frame' | 'rows' | 'typed' | 'turn'>, frame: TourFrame, row: number): string {
    const still = row < scene.rows - 1 && row !== frame.dial?.row
    const name = `${scene.frame} ${row} ${this.#near}`
    const drawn = still ? this.#drawn.get(name) : undefined

    if (drawn !== undefined) return drawn
    const markup = html(<TourLine line={shownLine(frame, scene, row)} />)

    if (still) this.#drawn.set(name, markup)

    return markup
  }

  #type(scene: Scene, frame: TourFrame) {
    const { frame: name, rows, typed, turn } = scene

    if (!this.#changed('screen', [name, rows, typed, turn, this.#near].join(' '))) return

    for (const [row, node] of this.#rows.entries()) {
      const markup = this.#line(scene, frame, row)

      if (this.#changed(`row ${row}`, markup)) fill(node, markup)
    }
  }

  #picture(scene: Scene, frame: TourFrame) {
    const palette = scene.tabs.at(-1)?.palette ?? ''
    const art = this.#arts[palette]
    const layer = this.#one('[data-tour-art]')

    if (layer && this.#changed('art', String(scene.art))) layer.style.opacity = String(scene.art)

    if (scene.art > 0 && this.#changed('hung', palette)) void this.#hangUp(palette)

    if (this.#changed('thumb', frame.thumb ? scene.frame : ''))
      fill(this.#one('[data-tour-pic]'), frame.thumb && art ? html(<TourThumb thumb={frame.thumb} art={art} />) : '')
  }

  async #hangUp(palette: string) {
    const picture = this.#pictureOf(palette)

    await picture
      ?.querySelector('img')
      ?.decode()
      .catch(() => {})

    if (this.#written.get('hung') !== palette) return

    for (const one of this.#all('[data-tour-art] > *')) one.toggleAttribute('data-on', one === picture)
  }

  #pictureOf(palette: string): HTMLElement | null {
    const layer = this.#one('[data-tour-art]')
    const kept = layer?.querySelector<HTMLElement>(`[data-name="${palette}"]`)
    const [art, theme] = [this.#arts[palette], this.#cast.get(palette)]

    if (kept || !layer || !art || !theme) return kept ?? null
    const picture = document.createElement('span')

    picture.dataset.name = palette
    picture.style.setProperty(
      '--cu',
      paint(theme, (shade) => shade.cursor),
    )
    picture.innerHTML = html(<TourPicture art={art} />)
    layer.append(picture)

    return picture
  }

  #prepare(chapter: number) {
    if (!this.#changed('fetched', String(chapter))) return

    for (const { bare, tabs } of [chapter, chapter + 1].flatMap((at) => STORY[at] ?? []))
      if (!bare) this.#pictureOf(tabs.at(-1)?.palette ?? '')
  }

  #look(scene: Scene, room: Room, near: boolean) {
    const { x, y, scale, cut } = cameraOf(scene, room, near)
    const move = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${scale.toFixed(4)})`
    const camera = this.#one('[data-tour-camera]')
    const spot = this.#one('[data-tour-spot]')

    camera?.toggleAttribute('data-still', scene.still)

    if (camera && this.#changed('camera', move)) camera.style.transform = move
    this.#one('[data-tour-body]')?.toggleAttribute('data-cut', cut)
    spot?.toggleAttribute('data-on', scene.spot !== null)

    if (scene.spot && this.#changed('spot', JSON.stringify(scene.spot)))
      for (const [side, cells] of Object.entries(scene.spot)) spot?.style.setProperty(`--${side}`, String(cells))
  }

  #press({ key, frame, turn }: Scene) {
    const holder = this.#one('[data-tour-cap]')
    const cap = holder?.firstElementChild ?? null

    holder?.toggleAttribute('data-on', key !== null)

    if (key === null) return

    if (this.#changed('cap', key)) fill(cap, html(<TourCap cap={key} />))

    if (this.#changed('pressed', `${frame} ${turn} ${key}`) && !reducedMotion())
      cap?.animate({ scale: [0.88, 1] }, { duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
  }
}

customElements.define('feature-tour', FeatureTour)
