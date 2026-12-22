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

function alike(one: Node, other: Node): boolean {
  if (one.nodeName !== other.nodeName || one.childNodes.length !== other.childNodes.length) return false

  return [...one.childNodes].every((child, at) => alike(child, other.childNodes[at] as Node))
}

function follow(one: Node, other: Node) {
  if (one instanceof Text) {
    one.data = (other as Text).data

    return
  }

  if (one instanceof Element && other instanceof Element) {
    for (const name of one.getAttributeNames()) if (!other.hasAttribute(name)) one.removeAttribute(name)

    for (const { name, value } of other.attributes) if (one.getAttribute(name) !== value) one.setAttribute(name, value)
  }

  for (const [at, child] of [...one.childNodes].entries()) follow(child, other.childNodes[at] as Node)
}

export function morph(target: Element | null, markup: string) {
  if (!target) return
  const template = document.createElement('template')
  template.innerHTML = markup
  const next = template.content

  if (
    target.childNodes.length === next.childNodes.length &&
    [...target.childNodes].every((child, at) => alike(child, next.childNodes[at] as Node))
  )
    for (const [at, child] of [...target.childNodes].entries()) follow(child, next.childNodes[at] as Node)
  else target.innerHTML = markup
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
