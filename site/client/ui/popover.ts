import { emit, type Reason } from './change'
import { enter, mark, rest } from './popup'

const GAP = 8

const EDGE = 16

const HEADER = '[data-site-header]'

const LABEL = `${HEADER} a[aria-current="page"] > [data-nav-label]`

const anchors = new WeakMap<Element, Element>()

const asked = new WeakMap<Element, string>()

let cause: { reason: Reason; popup: Element | null } | null = null

let pressed: Element | null = null

let input = ''

let following = 0

const DELAY = 300

const CLOSE_DELAY = 0

const waits = new WeakMap<Element, number>()

const hovered = new WeakSet<Element>()

const opened = new Set<HTMLElement>()

function isPopup(target: EventTarget | null): target is HTMLElement {
  return target instanceof HTMLElement && target.matches('[data-slot="popover"]')
}

function shown(element: Element): boolean {
  return element.getClientRects().length > 0
}

function invokers(popup: HTMLElement): Element[] {
  return [...document.querySelectorAll(`[popovertarget="${popup.id}"]`)]
}

function fixedAnchor(popup: HTMLElement): HTMLElement | null {
  return popup.dataset.anchor ? document.getElementById(popup.dataset.anchor) : null
}

function anchorOf(popup: HTMLElement): Element | undefined {
  const fixed = fixedAnchor(popup)

  if (fixed && shown(fixed)) return fixed
  const last = anchors.get(popup)

  return last && shown(last) ? last : invokers(popup).find(shown)
}

function note(reason: Reason, popup: Element | null) {
  const mine = { reason, popup }
  cause = mine
  window.setTimeout(() => {
    if (cause === mine) cause = null
  })
}

function reasonFor(popup: HTMLElement, opening: boolean): Reason {
  if (cause && (cause.popup === null || cause.popup === popup)) return cause.reason

  return !opening && pressed && !popup.contains(pressed) ? 'outside-press' : 'none'
}

export function hide(popup: HTMLElement, reason: Reason) {
  if (!popup.matches(':popover-open')) return
  const before = cause
  cause = { reason, popup }
  popup.hidePopover()
  cause = before
}

export function show(popup: HTMLElement, reason: Reason) {
  if (popup.matches(':popover-open')) return
  const before = cause
  cause = { reason, popup }
  popup.showPopover()
  cause = before
}

function placing(popup: HTMLElement): (() => void) | null {
  const align = popup.dataset.align
  const anchor = anchorOf(popup)

  if (!align || !anchor) return null

  if (!asked.has(popup)) asked.set(popup, popup.dataset.side ?? 'bottom')
  const spot = anchor.getBoundingClientRect()
  const across = `${spot.width}px`

  if (popup.style.getPropertyValue('--anchor-width') !== across) popup.style.setProperty('--anchor-width', across)
  const width = popup.offsetWidth
  const height = popup.offsetHeight
  const gap = Number(popup.dataset.offset ?? GAP)
  const foot = document.querySelector(HEADER)?.getBoundingClientRect().bottom ?? 0
  const roof = foot + EDGE
  const floor = window.innerHeight - EDGE
  const below = floor - spot.bottom - gap
  const above = spot.top - gap - roof
  const up = asked.get(popup) === 'top' ? height <= above || above > below : height > below && above > below

  const edge =
    align === 'end' ? spot.right - width : align === 'center' ? spot.left + (spot.width - width) / 2 : spot.left

  const left = Math.max(EDGE, Math.min(edge, window.innerWidth - width - EDGE))
  const lowest = popup.dataset.variant === 'note' ? Math.max(roof, floor - height) : Number.POSITIVE_INFINITY
  const top = up ? Math.max(roof, spot.top - gap - height) : Math.min(spot.bottom + gap, lowest)
  const label = document.querySelector(LABEL)?.getBoundingClientRect()

  return () => {
    popup.dataset.side = up ? 'top' : 'bottom'
    popup.toggleAttribute('data-over', top < spot.bottom && top + height > spot.top)
    popup.toggleAttribute('data-under', top < foot)
    popup.style.top = `${top}px`
    popup.style.left = `${left}px`
    popup.style.setProperty('--under', `${foot - top}px`)
    popup.style.setProperty('--label-from', `${(label?.left || -EDGE) - left}px`)
    popup.style.setProperty('--label-to', `${(label?.right || -EDGE) - left}px`)
    popup.style.setProperty(
      '--transform-origin',
      `${Math.max(0, Math.min(spot.left + spot.width / 2 - left, width))}px ${up ? '100%' : '0'}`,
    )
  }
}

function place(popup: HTMLElement) {
  placing(popup)?.()
}

function placings(): (() => void)[] {
  for (const popup of opened) if (!popup.matches(':popover-open')) opened.delete(popup)

  return [...opened].flatMap((popup) => placing(popup) ?? [])
}

function follow() {
  if (following !== 0) return

  following = requestAnimationFrame(() => {
    following = 0

    for (const put of placings()) put()
  })
}

function scrolled() {
  const moves = placings()

  if (moves.length > 0)
    requestAnimationFrame(() => {
      for (const put of moves) put()
    })
}

document.addEventListener(
  'pointerdown',
  (event) => {
    input = event.pointerType
    pressed = event.target as Element
  },
  true,
)

for (const kind of ['pointerup', 'pointercancel'] as const) {
  document.addEventListener(
    kind,
    () => {
      const mine = pressed
      window.setTimeout(() => {
        if (pressed === mine) pressed = null
      })
    },
    true,
  )
}

document.addEventListener(
  'keydown',
  (event) => {
    input = 'keyboard'

    if (event.key === 'Escape') note('escape-key', null)
  },
  true,
)

document.addEventListener(
  'click',
  (event) => {
    const trigger = (event.target as Element | null)?.closest('[data-slot="popover-trigger"]')
    const popup = document.getElementById(trigger?.getAttribute('popovertarget') ?? '')

    if (!trigger || !isPopup(popup)) return
    anchors.set(popup, trigger)
    window.clearTimeout(waits.get(popup))

    if (hovered.has(popup) && popup.matches(':popover-open')) {
      hovered.delete(popup)
      event.preventDefault()

      return
    }

    note('trigger-press', popup)
  },
  true,
)

function hoverTrigger(event: PointerEvent): HTMLElement | null {
  if (event.pointerType === 'touch' || !(event.target instanceof Element)) return null
  const trigger = event.target.closest<HTMLElement>('[data-slot="popover-trigger"][data-open-on-hover]')

  return trigger && !trigger.contains(event.relatedTarget as Node | null) ? trigger : null
}

function hover(trigger: HTMLElement, open: boolean) {
  const popup = document.getElementById(trigger.getAttribute('popovertarget') ?? '')

  if (!isPopup(popup) || (!open && !hovered.has(popup))) return
  window.clearTimeout(waits.get(popup))
  const wait = Number((open ? trigger.dataset.delay : trigger.dataset.closeDelay) ?? (open ? DELAY : CLOSE_DELAY))

  waits.set(
    popup,
    window.setTimeout(() => {
      if (!open) return hide(popup, 'trigger-hover')

      if (popup.matches(':popover-open')) return
      anchors.set(popup, trigger)
      hovered.add(popup)
      show(popup, 'trigger-hover')
    }, wait),
  )
}

document.addEventListener('pointerover', (event) => {
  const trigger = hoverTrigger(event)

  if (trigger) hover(trigger, true)
})

document.addEventListener('pointerout', (event) => {
  const trigger = hoverTrigger(event)

  if (trigger) hover(trigger, false)
})

document.addEventListener(
  'beforetoggle',
  (event) => {
    const popup = event.target

    if (!isPopup(popup)) return
    const opening = (event as ToggleEvent).newState === 'open'
    const reason = reasonFor(popup, opening)
    const trigger = reason === 'trigger-press' ? (anchors.get(popup) ?? null) : null

    if (!opening) {
      opened.delete(popup)
      hovered.delete(popup)
      emit(popup, 'openchange', { open: false, reason, trigger }, false)
      mark(popup, false)
      rest(popup)

      return
    }

    const by = input

    enter(popup, () => {
      place(popup)

      if (by !== 'touch') popup.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    })

    if (!emit(popup, 'openchange', { open: true, reason, trigger }, true)) {
      rest(popup)
      event.preventDefault()

      return
    }

    opened.add(popup)
    mark(popup, true)
  },
  true,
)

document.addEventListener('focusout', (event) => {
  const popup = (event.target as Element | null)?.closest<HTMLElement>('[data-slot="popover"]')
  const next = event.relatedTarget

  if (!popup?.matches(':popover-open') || !(next instanceof Element) || popup.contains(next)) return

  if (next.closest(`[popovertarget="${popup.id}"]`) || fixedAnchor(popup)?.contains(next)) return
  hide(popup, 'focus-out')
})

window.addEventListener('resize', () => {
  for (const popup of opened) {
    const all = invokers(popup)

    if (all.length > 0 && !all.some(shown)) hide(popup, 'window-resize')
  }

  follow()
})

window.addEventListener('scroll', scrolled, { capture: true, passive: true })

if (CSS.supports('selector(:popover-open)')) {
  for (const popup of document.querySelectorAll<HTMLElement>('[data-slot="popover"]:popover-open')) opened.add(popup)

  if (opened.size > 0) follow()
}
