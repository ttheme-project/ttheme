import { PhraseText } from '@/components/phrase'
import { type Phrase, plain } from '@/lib/phrase'
import { html } from '@/lib/render'
import { plural } from '@/lib/utils'

let tallying = 0

export function readJson<T>(host: Element, selector: string): T {
  const script = host.querySelector<HTMLScriptElement>(selector)

  if (!script?.textContent) throw new Error(`${selector} is missing`)

  return JSON.parse(script.textContent) as T
}

export function fill(target: Element | null, markup: string) {
  if (target) target.innerHTML = markup
}

export function say(target: Element | null, phrase: Phrase) {
  if (target) target.innerHTML = html(PhraseText({ phrase }))
}

export function swap(target: Element | null, markup: string) {
  if (!target) return
  const template = document.createElement('template')
  template.innerHTML = markup
  target.replaceWith(template.content)
}

export function parsed(markup: string): HTMLElement {
  const template = document.createElement('template')
  template.innerHTML = markup

  return template.content.firstElementChild as HTMLElement
}

export function arrange(holder: Element, next: readonly Node[]) {
  const kept = new Set(next)

  for (const child of Array.from(holder.childNodes)) if (!kept.has(child)) child.remove()
  let at = holder.firstChild

  for (const node of next)
    if (node === at) at = at.nextSibling
    else if (at) at.before(node)
    else holder.append(node)
}

export function whenIdle(run: () => void, timeout: number) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout })
  else setTimeout(run)
}

function follow(one: Node, other: Node) {
  if (one instanceof Text) {
    one.data = (other as Text).data

    return
  }

  if (!(one instanceof Element) || !(other instanceof Element)) return

  for (const name of one.getAttributeNames()) if (!other.hasAttribute(name)) one.removeAttribute(name)

  for (const { name, value } of other.attributes) if (one.getAttribute(name) !== value) one.setAttribute(name, value)
}

function level(one: Node, other: Node) {
  if (!(one instanceof Element) || !(other instanceof Element)) return

  if (!one.firstChild && other.firstChild instanceof Text) one.append('')
  else if (!other.firstChild && one.firstChild instanceof Text) other.append('')
}

function pairs(one: Node | null, other: Node | null, apart: [Node, Node][]): boolean {
  while (one && other) {
    if (!one.isEqualNode(other)) {
      if (one.nodeName !== other.nodeName) return false
      apart.push([one, other])
      level(one, other)

      if (!pairs(one.firstChild, other.firstChild, apart)) return false
    }

    one = one.nextSibling
    other = other.nextSibling
  }

  return one === other
}

function blend(one: Node | null, other: Node | null, apart: [Node, Node][] = []): boolean {
  if (!pairs(one, other, apart)) return false

  for (const [from, to] of apart) follow(from, to)

  return true
}

export function morph(target: Element | null, markup: string) {
  if (!target) return
  const template = document.createElement('template')
  template.innerHTML = markup

  if (!blend(target.firstChild, template.content.firstChild)) target.innerHTML = markup
}

export function morphRows(target: Element, rows: readonly string[], shown: readonly string[] = []) {
  if (rows.length !== shown.length || rows.length !== target.children.length) return morph(target, rows.join(''))

  for (const [at, row] of [...target.children].entries()) {
    if (rows[at] === shown[at]) continue
    const next = parsed(rows[at] as string)

    if (row.nodeName !== next.nodeName || !blend(row.firstChild, next.firstChild, [[row, next]])) row.replaceWith(next)
  }
}

export function announce(phrase: Phrase) {
  const region = document.querySelector('[data-announce]')

  if (!region) return
  region.textContent = ''
  window.setTimeout(() => {
    region.innerHTML = html(PhraseText({ phrase }))
  }, 50)
}

export function tally(count: number) {
  window.clearTimeout(tallying)
  tallying = window.setTimeout(
    () => announce(plain(count === 0 ? 'no palette matches' : plural(count, 'palette'))),
    500,
  )
}

export function plainClick(event: MouseEvent): boolean {
  return event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
}

export function pageLink(target: EventTarget | null): HTMLAnchorElement | null {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null

  if (!link || link.target || link.matches('[download], [data-pick]') || link.origin !== location.origin) return null

  return link.pathname === location.pathname && link.search === location.search ? null : link
}

export function reducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

const FADE_EASING = 'cubic-bezier(0.3, 0.7, 0.2, 1)'

export function ghostOf(node: HTMLElement): HTMLElement {
  const ghost = node.cloneNode(true) as HTMLElement

  ghost.dataset.ghost = ''
  ghost.setAttribute('aria-hidden', 'true')
  ghost.style.position = 'absolute'
  ghost.style.opacity = getComputedStyle(node).opacity

  return ghost
}

export function fadeFrom(ghost: HTMLElement, next: HTMLElement) {
  const gone = () => ghost.remove()

  for (const animation of next.getAnimations()) animation.cancel()
  next.before(ghost)
  next.animate({ opacity: [0, 1] }, { duration: 280, delay: 120, easing: FADE_EASING, fill: 'backwards' })
  ghost.animate({ opacity: 0 }, { duration: 120, easing: FADE_EASING, fill: 'forwards' }).finished.then(gone, gone)
}
