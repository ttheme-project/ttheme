import { NAV_DRAWER } from '@/components/nav-drawer'
import { DraftCard, InUseCard, MENUS, NAV_ANCHOR } from '@/components/site-menus'
import { SEARCH_POPUP } from '@/components/site-search'
import { DRAFT_KEY, type DraftLine, draftLines, STORE } from '@/lib/drafts'
import { palettePath } from '@/lib/gallery'
import type { MenuWork } from '@/lib/menu'
import { html } from '@/lib/render'
import type { SearchWork } from '@/lib/search'
import type { Theme } from '@/lib/themes'
import { WEAR_EVENT } from '@/lib/wear'
import { workPath } from '@/lib/works'
import { ago } from '../../src/core/text.ts'
import { dockAll } from './dock'
import { swap } from './dom'
import { afterPaint } from './palettes'
import { heldIndex, searchIndex } from './search-index'
import type { OpenChange } from './ui/change'
import { hide as hideDialog } from './ui/dialog'
import { hide, show } from './ui/popover'
import { fallback, recall } from './wear'

const OPEN_MS = 50

const CLOSE_MS = 50

const AIM_MS = 40

const SLOW_PX_PER_MS = 0.1

const BUFFER = 0.5

const SWAP_MS = 80

const POPUPS = Object.values(MENUS)

function popupOf(target: EventTarget | null): HTMLElement | null {
  const id = target instanceof Element ? target.closest<HTMLElement>('[data-menu-item]')?.dataset.menuItem : undefined

  return id ? document.getElementById(id) : null
}

function leaving(link: HTMLAnchorElement, event: MouseEvent): boolean {
  return (
    link.origin === location.origin &&
    link.target === '' &&
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
  )
}

function drawerOf(): HTMLDialogElement | null {
  const drawer = document.getElementById(NAV_DRAWER)

  return drawer instanceof HTMLDialogElement ? drawer : null
}

function isOpen(popup: HTMLElement | null): boolean {
  return popup?.matches(':popover-open') ?? false
}

function hang(popup: HTMLElement) {
  show(popup, 'trigger-hover')
  dockAll()
}

function swapTo(popup: HTMLElement, last: HTMLElement) {
  const from = last.offsetHeight
  const swapped = [last, popup]

  for (const one of swapped) one.dataset.swap = ''
  hang(popup)
  popup.style.setProperty('--grown-from', String(Math.min(1, from / Math.max(1, popup.offsetHeight))))
  window.setTimeout(() => {
    for (const one of swapped) delete one.dataset.swap
  }, SWAP_MS)
}

type Point = readonly [number, number]

const AWAY: Point = [-1, -1]

function crosses([x, y]: Point, [xi, yi]: Point, [xj, yj]: Point): boolean {
  return yi >= y !== yj >= y && x <= ((xj - xi) * (y - yi)) / (yj - yi) + xi
}

function inQuad(point: Point, a: Point, b: Point, c: Point, d: Point): boolean {
  const edges = [crosses(point, a, b), crosses(point, b, c), crosses(point, c, d), crosses(point, d, a)]

  return edges.filter(Boolean).length % 2 === 1
}

function inTrough([x, y]: Point, item: DOMRect, panel: DOMRect): boolean {
  const narrow = panel.width > item.width ? item : panel
  const top = Math.min(panel.top + 1, item.bottom - 1)
  const bottom = Math.max(panel.top + 1, item.bottom - 1)

  return x >= narrow.left && x <= narrow.right && y >= top && y <= bottom
}

function inCone([x, y]: Point, at: Point, item: DOMRect, panel: DOMRect): boolean {
  const wider = panel.width > item.width
  const fromRight = x > panel.right - panel.width / 2
  const offset = wider ? BUFFER / 2 : BUFFER * 4
  const one = wider || fromRight ? x + offset : x - offset
  const two = !wider && fromRight ? x + offset : x - offset
  const tip = y - BUFFER
  const near = panel.top + BUFFER
  const start = fromRight || wider ? near : panel.bottom
  const end = fromRight && !wider ? panel.bottom : near

  return inQuad(at, [one, tip], [two, tip], [panel.left, start], [panel.right, end])
}

function menuWork(work: SearchWork): MenuWork {
  return {
    id: work.id,
    name: work.name,
    native: work.native,
    lang: work.lang,
    path: work.path,
    art: work.art,
    facets: work.facets,
  }
}

interface Wait {
  to: 'open' | 'close'
  popup: HTMLElement
  timer: number
}

interface Aim {
  from: Point
  last: { x: number; y: number; at: number } | null
  timer: number
}

interface Block {
  popup: HTMLElement
  nav: HTMLElement
  item: HTMLElement
}

class SiteMenus extends HTMLElement {
  #wait: Wait | null = null
  #pinned: HTMLElement | null = null
  #aim: Aim | null = null
  #blocked: Block | null = null
  #pointer = AWAY

  #moved = (event: PointerEvent) => {
    const popup = event.pointerType === 'mouse' ? popupOf(event.target) : null

    if (popup) this.#reach(popup)
  }

  #out = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const from = popupOf(event.target)

    if (from && from === popupOf(event.relatedTarget)) return

    if (from && from === this.#blocked?.popup && isOpen(from)) {
      if (!(event.relatedTarget instanceof Node && from.contains(event.relatedTarget))) this.#aimFrom(event)

      return
    }

    this.#later()
  }

  #tracked = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    this.#pointer = [event.clientX, event.clientY]
    const blocked = this.#blocked

    if (!blocked) return
    const under = document.elementFromPoint(...this.#pointer)

    if (blocked.item.contains(under) || blocked.popup.contains(under)) this.#stopAim()
    else if (this.#aim) this.#judge(this.#pointer, true)
    else this.#aimFrom(event)
  }

  #gone = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    this.#pointer = AWAY

    if (this.#blocked) this.#release()
  }

  #press = (event: MouseEvent) => {
    const popup = popupOf(event.target)

    if (!popup) return
    this.#settle()

    if (!(event.target as Element).closest('[data-menu-trigger]')) {
      const open = this.#open()

      if (open) hide(open, 'trigger-press')

      return
    }

    if (!isOpen(popup)) return
    event.preventDefault()

    if (this.#pinned === popup) hide(popup, 'trigger-press')
    else this.#pinned = popup
  }

  #enter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return

    if (this.#wait?.to === 'close') this.#settle()
    this.#unblock()
  }

  #leave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') this.#later()
  }

  #changed = (event: CustomEvent<OpenChange>) => {
    const popup = event.target
    const { open, reason } = event.detail

    if (!(popup instanceof HTMLElement) || !POPUPS.includes(popup.id as (typeof POPUPS)[number])) return

    if (open) this.#pinned = reason === 'trigger-hover' ? null : popup
    else if (this.#pinned === popup) this.#pinned = null

    if (open && reason === 'trigger-hover') this.#block(popup)
    else if (open || this.#blocked?.popup === popup) this.#unblock()

    if (open && popup.id === MENUS.builder) this.#drafts()
  }

  #wore = (event: Event) => this.#inUse((event as CustomEvent<Theme>).detail)

  #drawerPress = (event: MouseEvent) => {
    const drawer = event.currentTarget as HTMLDialogElement
    const target = event.target as Element

    if (!drawer.open) return

    const link = target.closest('a[href]')

    if (link instanceof HTMLAnchorElement && leaving(link, event)) void hideDialog(drawer, 'item-press')
  }

  #fit = () => {
    const drawer = drawerOf()
    const trigger = document.querySelector(`[commandfor="${NAV_DRAWER}"]`)

    if (drawer?.open && trigger?.getClientRects().length === 0) drawer.close()
  }

  #back = (event: PageTransitionEvent) => {
    if (event.persisted) drawerOf()?.close()
  }

  connectedCallback() {
    this.addEventListener('pointermove', this.#moved)
    this.addEventListener('pointerout', this.#out)
    this.addEventListener('click', this.#press)
    document.addEventListener('pointermove', this.#tracked)
    document.documentElement.addEventListener('pointerleave', this.#gone)
    document.addEventListener('openchange', this.#changed)
    document.addEventListener(WEAR_EVENT, this.#wore)
    drawerOf()?.addEventListener('click', this.#drawerPress)
    window.addEventListener('resize', this.#fit)
    window.addEventListener('pageshow', this.#back)

    for (const popup of this.#popups()) {
      popup.addEventListener('pointerenter', this.#enter)
      popup.addEventListener('pointerleave', this.#leave)
    }

    this.#inUse(recall() ?? fallback())
    this.#drafts()
  }

  disconnectedCallback() {
    this.removeEventListener('pointermove', this.#moved)
    this.removeEventListener('pointerout', this.#out)
    this.removeEventListener('click', this.#press)
    document.removeEventListener('pointermove', this.#tracked)
    document.documentElement.removeEventListener('pointerleave', this.#gone)
    document.removeEventListener('openchange', this.#changed)
    document.removeEventListener(WEAR_EVENT, this.#wore)
    drawerOf()?.removeEventListener('click', this.#drawerPress)
    window.removeEventListener('resize', this.#fit)
    window.removeEventListener('pageshow', this.#back)

    for (const popup of this.#popups()) {
      popup.removeEventListener('pointerenter', this.#enter)
      popup.removeEventListener('pointerleave', this.#leave)
    }

    this.#settle()
    this.#unblock()
  }

  #popups(): HTMLElement[] {
    return POPUPS.flatMap((id) => {
      const popup = document.getElementById(id)

      return popup ? [popup] : []
    })
  }

  #open(): HTMLElement | null {
    return this.#popups().find(isOpen) ?? null
  }

  #settle() {
    window.clearTimeout(this.#wait?.timer)
    this.#wait = null
  }

  #waited() {
    const wait = this.#wait

    if (!wait) return
    this.#wait = null
    const { popup } = wait

    const under = wait.to === 'close' ? popupOf(document.elementFromPoint(...this.#pointer)) : null

    if (wait.to === 'open') hang(popup)
    else if (under) this.#reach(under)
    else if (this.#pinned !== popup && !popup.matches(':hover') && !this.querySelector(':hover')) hide(popup, 'none')
  }

  #reach(popup: HTMLElement) {
    if (this.#wait?.to === 'open' && this.#wait.popup === popup) return
    this.#settle()

    if (isOpen(popup) || isOpen(document.getElementById(SEARCH_POPUP))) return
    const last = this.#pinned === null ? this.#open() : null

    if (last) swapTo(popup, last)
    else this.#wait = { to: 'open', popup, timer: window.setTimeout(() => this.#waited(), OPEN_MS) }
  }

  #later() {
    this.#settle()
    const popup = this.#open()

    if (!popup || this.#pinned === popup) return
    this.#wait = { to: 'close', popup, timer: window.setTimeout(() => this.#waited(), CLOSE_MS) }
  }

  #aimFrom({ clientX, clientY }: PointerEvent) {
    this.#settle()
    this.#stopAim()
    this.#aim = { from: [clientX, clientY], last: null, timer: 0 }
    this.#judge([clientX, clientY], false)
  }

  #judge(at: Point, moving: boolean) {
    const aim = this.#aim
    const blocked = this.#blocked

    if (!aim || !blocked) return
    window.clearTimeout(aim.timer)
    const item = blocked.item.getBoundingClientRect()
    const panel = blocked.popup.getBoundingClientRect()

    if (aim.from[1] <= item.top + 1) {
      this.#release()

      return
    }

    if (inTrough(at, item, panel)) return

    if ((moving && this.#slow(aim, at)) || !inCone(aim.from, at, item, panel)) {
      this.#release()

      return
    }

    aim.timer = window.setTimeout(() => this.#release(), AIM_MS)
  }

  #slow(aim: Aim, [x, y]: Point): boolean {
    const at = performance.now()
    const last = aim.last
    aim.last = { x, y, at }

    if (!last || at === last.at) return false
    const elapsed = at - last.at

    return (x - last.x) ** 2 + (y - last.y) ** 2 < (elapsed * SLOW_PX_PER_MS) ** 2
  }

  #release() {
    this.#unblock()
    this.#later()
  }

  #stopAim() {
    window.clearTimeout(this.#aim?.timer)
    this.#aim = null
  }

  #block(popup: HTMLElement) {
    this.#unblock()
    const nav = document.getElementById(NAV_ANCHOR)
    const item = this.querySelector<HTMLElement>(`[data-menu-item="${popup.id}"]`)

    if (!nav || !item) return
    nav.style.pointerEvents = 'none'
    item.style.pointerEvents = 'auto'
    this.#blocked = { popup, nav, item }
  }

  #unblock() {
    const blocked = this.#blocked
    this.#stopAim()

    if (!blocked) return
    blocked.nav.style.removeProperty('pointer-events')
    blocked.item.style.removeProperty('pointer-events')
    this.#blocked = null
  }

  #inUse(theme: Theme | null) {
    const card = document.querySelector<HTMLElement>('[data-feature="browse"] [data-in-use]')

    if (!card || !theme) return
    const id = theme.work?.id ?? ''
    const known = id ? heldIndex()?.works.find((work) => work.id === id) : undefined

    if (card.dataset.work === id && (card.hasAttribute('data-held') || !known)) {
      card.setAttribute('data-ready', '')

      if (!card.hasAttribute('data-held')) this.#fetchFor(id)

      return
    }

    const work: MenuWork | null = known
      ? menuWork(known)
      : theme.work
        ? { ...theme.work, path: workPath(theme.work.id), art: null, facets: '' }
        : null

    swap(
      card,
      html(
        InUseCard({
          work,
          href: work?.path ?? palettePath(theme),
          ready: true,
          held: id === '' || known !== undefined,
        }),
      ),
    )

    if (id && !known) this.#fetchFor(id)
  }

  #fetchFor(id: string) {
    afterPaint(() =>
      searchIndex().then(
        () => {
          if ((recall() ?? fallback())?.work?.id === id) this.#inUse(recall() ?? fallback())
        },
        () => undefined,
      ),
    )
  }

  #drafts() {
    let drafts: DraftLine[]

    try {
      drafts = draftLines(localStorage.getItem(STORE))
    } catch {
      return
    }

    const latest = drafts[0]
    const feature = document.querySelector('[data-feature="builder"]')

    if (!latest || !feature?.firstElementChild) return
    swap(
      feature.firstElementChild,
      html(
        DraftCard({
          name: latest.name,
          colors: latest.made,
          when: `Edited ${ago(latest.at)}`,
          href: `/builder?${new URLSearchParams({ [DRAFT_KEY]: latest.id })}`,
        }),
      ),
    )
  }
}

customElements.define('site-menus', SiteMenus)
