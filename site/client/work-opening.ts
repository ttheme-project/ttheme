import { arrange, reducedMotion } from './dom'

const KEPT = '[data-site-header], [data-footer-reach]'

const FADE: KeyframeAnimationOptions = { duration: 180, easing: 'ease-out' }

class WorkOpening extends HTMLElement {
  #left = new AbortController()
  #leaving = false

  connectedCallback() {
    const { signal } = this.#left

    window.addEventListener('beforeunload', this.#leave, { signal })
    window.addEventListener('pageshow', this.#restored, { signal })

    if ('navigation' in window) window.navigation.addEventListener('navigate', this.#navigate, { signal })

    fetch(location.href, { headers: { accept: 'text/html' }, signal })
      .then((answer) => answer.text())
      .then((text) => this.#show(new DOMParser().parseFromString(text, 'text/html')))
      .catch(() => {
        if (!signal.aborted && !this.#leaving) location.replace(this.dataset.whole ?? '/')
      })
  }

  disconnectedCallback() {
    this.#left.abort()
  }

  #leave = () => {
    this.#leaving = true
  }

  #navigate = (event: NavigateEvent) => {
    if (!event.destination.sameDocument) this.#leave()
  }

  #restored = (event: PageTransitionEvent) => {
    if (event.persisted) location.reload()
  }

  #show(whole: Document) {
    const page = this.parentElement
    const next = whole.querySelector('[data-site-header]')?.parentElement

    if (!page || !next) throw new Error('the page of a work came without its header')
    const kept = [...page.children].filter((part) => part.matches(KEPT))

    const parts = [...next.children].map(
      (part) => kept.find((old) => part.matches(KEPT) && old.localName === part.localName) ?? part,
    )

    const { dataset } = document.documentElement

    page.className = next.className
    arrange(page, parts)
    document.title = whole.title

    if (!reducedMotion()) for (const part of parts) if (!kept.includes(part)) part.animate({ opacity: [0, 1] }, FADE)

    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (dataset.arriving === '') dataset.arriving = 'done'
      }),
    )
  }
}

customElements.define('work-opening', WorkOpening)
