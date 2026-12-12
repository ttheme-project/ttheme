const SHOWN = 0.4

function finite(animation: Animation): boolean {
  return animation.playState === 'running' && Number.isFinite(animation.effect?.getComputedTiming().endTime)
}

class InView extends HTMLElement {
  #watch: IntersectionObserver | undefined

  connectedCallback() {
    if (this.hasAttribute('data-seen')) return
    this.#watch = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.intersectionRatio >= SHOWN)) return
        this.#watch?.disconnect()
        this.setAttribute('data-seen', '')
        requestAnimationFrame(() => this.#settle())
      },
      { threshold: SHOWN },
    )
    this.#watch.observe(this)
  }

  disconnectedCallback() {
    this.#watch?.disconnect()
  }

  #settle() {
    const entering = this.getAnimations({ subtree: true }).filter(finite)
    const done = () => this.setAttribute('data-done', '')

    Promise.allSettled(entering.map((animation) => animation.finished)).then(done, done)
  }
}

customElements.define('in-view', InView)
