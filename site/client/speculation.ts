import { CHOICES } from '@/lib/choice'
import { MODE_KEY } from '@/lib/mode'
import { PREFETCH_RULES } from '@/lib/speculation'
import { WEAR_KEY } from '@/lib/wear'
import { pageLink } from './dom'

const REST_MS = 65

const MOST_AHEAD = 2

const ahead: HTMLAnchorElement[] = []

let under: HTMLAnchorElement | null = null

let resting = 0

function replace(text?: string) {
  const rules = document.querySelector('script[type="speculationrules"]')

  if (!rules) return
  const fresh = document.createElement('script')
  fresh.type = 'speculationrules'
  fresh.textContent = text ?? rules.textContent
  rules.remove()
  setTimeout(() => document.head.append(fresh))
}

export function respeculate() {
  setTimeout(replace)
}

function openAhead(link: HTMLAnchorElement) {
  if (link.hasAttribute('data-ahead')) return
  link.setAttribute('data-ahead', '')
  ahead.push(link)

  if (ahead.length > MOST_AHEAD) ahead.shift()?.removeAttribute('data-ahead')
}

function rest({ pointerType, target }: PointerEvent) {
  const link = pointerType === 'mouse' ? pageLink(target) : null

  if (link === under) return
  under = link
  clearTimeout(resting)

  if (link) resting = window.setTimeout(openAhead, REST_MS, link)
}

if (!('prerendering' in document)) replace(PREFETCH_RULES)

document.addEventListener('pointerover', rest, { capture: true, passive: true })

window.addEventListener('storage', (event) => {
  if (event.key === WEAR_KEY || event.key === MODE_KEY || Object.values(CHOICES).some(({ key }) => key === event.key))
    respeculate()
})
