import { NAV_ANCHOR } from '@/components/site-menus'

const LINE = 2

export const BRIM = LINE + 2

const TURN = 12

const LEAD = 10

export const STUB = 44

const LEAN = 43

const STRETCH = 48

const DOCKED = '[data-slot="popover"][data-dock]'

type Span = readonly [left: number, right: number]

const popups = document.querySelectorAll<HTMLElement>(DOCKED)

let following = 0

const px = (value: string) => Number.parseFloat(value) || 0

function underNav(popup: HTMLElement, tab: Span, from: number, to: number): Span {
  popup.style.width = ''
  const width = popup.offsetWidth
  const nav = document.getElementById(NAV_ANCHOR)?.getBoundingClientRect().left ?? 0
  const left = Math.round(Math.max(from, Math.min(nav - LEAD, to - width)))
  const right = left + width

  const [foot] = [Math.round(tab[0] + LINE * Math.SQRT2), Math.round(tab[1] - LEAN)]
    .filter((at) => at - width >= from && at - right <= STRETCH)
    .toSorted((one, two) => Math.abs(one - right) - Math.abs(two - right))

  return foot === undefined ? [left, right] : [Math.min(left, foot - width), foot]
}

function underSearch(popup: HTMLElement, tools: HTMLElement, tab: Span, to: number): Span {
  const whole = getComputedStyle(tools).getPropertyValue('--whole') !== ''
  popup.toggleAttribute('data-whole', whole)

  return whole ? [0, document.documentElement.clientWidth] : [Math.round(tab[0] + STUB), Math.round(to)]
}

function dock(popup: HTMLElement, row: HTMLElement, tools: HTMLElement, tab: Span) {
  const from = px(getComputedStyle(row).paddingLeft) - TURN
  const to = row.clientWidth - from

  const [left, right] =
    popup.dataset.dock === 'start' ? underNav(popup, tab, from, to) : underSearch(popup, tools, tab, to)

  popup.style.top = `${row.getBoundingClientRect().bottom - BRIM}px`
  popup.style.left = `${left}px`
  popup.style.width = `${right - left}px`
}

export function dockAll() {
  const shown = [...popups].filter((popup) => popup.getClientRects().length > 0)
  const row = document.querySelector<HTMLElement>('[data-header-row]')
  const tools = row?.querySelector<HTMLElement>('[data-tools]')
  const worn = tools?.querySelector<HTMLElement>('[data-tool="worn"]')

  if (shown.length === 0 || !row || !tools || !worn) return
  const { left } = tools.getBoundingClientRect()
  const tab: Span = [left, left + px(getComputedStyle(worn).width)]

  for (const popup of shown) dock(popup, row, tools, tab)
}

function follow() {
  following ||= requestAnimationFrame(() => {
    following = 0
    dockAll()
  })
}

document.addEventListener('openchange', (event) => {
  if (event.target instanceof Element && event.target.matches(DOCKED)) follow()
})

const tools = document.querySelector('[data-tools]')

if (tools) new ResizeObserver(dockAll).observe(tools)

window.addEventListener(
  'scroll',
  () => {
    if ([...popups].some((popup) => popup.matches(':popover-open'))) follow()
  },
  { capture: true, passive: true },
)

window.addEventListener('resize', follow)
