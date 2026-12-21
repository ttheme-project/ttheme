class FooterEdges extends HTMLElement {
  #watch: ResizeObserver | null = null

  connectedCallback() {
    const top = this.parentElement?.querySelector<HTMLElement>('[data-footer-top]')

    if (!top) return
    this.#watch = new ResizeObserver(() => this.style.setProperty('--footer-field', `${top.offsetHeight}px`))
    this.#watch.observe(top)
  }

  disconnectedCallback() {
    this.#watch?.disconnect()
    this.#watch = null
  }
}

customElements.define('footer-edges', FooterEdges)
