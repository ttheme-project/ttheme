import type { Hex, Oklch } from '../../core/color.ts'
import { need } from '../../core/need.ts'
import { lchIn } from '../../core/slots.ts'
import { brightLinks, following, offsetOf, placed } from '../../core/tune.ts'
import type { Links, Snapshot } from './types.ts'

export function sameLinks(one: Links, other: Links): boolean {
  return (
    one.size === other.size &&
    one.entries().every(([bright, by]) => {
      const there = other.get(bright)

      return there !== undefined && there.l === by.l && there.c === by.c && there.h === by.h
    })
  )
}

export class Swatches {
  list: Hex[]
  lch: Oklch[]
  links: Links

  constructor(list: Hex[], linked: Hex[]) {
    this.list = list
    this.lch = this.lchs()
    this.links = brightLinks(linked)
  }

  hexAt(slot: number): Hex {
    return need(this.list[slot], 'the color of a slot')
  }

  lchAt(slot: number): Oklch {
    return need(this.lch[slot], 'the lightness, chroma and hue of a slot')
  }

  lchOf(hex: Hex): Oklch {
    return lchIn(this.list, hex)
  }

  snapshot(): Snapshot {
    return { list: this.list, lch: this.lch, links: this.links }
  }

  restore(snap: Snapshot): void {
    this.list = snap.list
    this.lch = snap.lch
    this.links = snap.links
  }

  take(list: Hex[]): void {
    this.list = list
    this.lch = this.lchs()
  }

  open(list: Hex[]): void {
    this.take(list)
    this.links = brightLinks(this.list)
  }

  relink(list: Hex[]): void {
    this.links = brightLinks(list)
  }

  fixed(next: Hex[]): void {
    const was = this.list
    this.list = next
    this.lch = next.map((c, i) => (c === was[i] ? this.lchAt(i) : this.lchOf(c)))
  }

  put(slot: number, color: Hex): void {
    this.list = this.list.with(slot, color)
    this.lch = this.lch.with(slot, this.lchOf(color))
  }

  lay(slot: number, at: { lch: Oklch; hex: Hex }): void {
    this.lch = this.lch.with(slot, at.lch)
    this.list = this.list.with(slot, at.hex)
  }

  place(slot: number, l: number, c: number, h: number): void {
    this.lay(slot, placed(l, c, h))
  }

  link(normal: number, bright: number): void {
    this.links = new Map(this.links).set(bright, offsetOf(this.lchAt(normal), this.lchAt(bright)))
  }

  unlink(bright: number): void {
    this.links = new Map(this.links.entries().filter(([slot]) => slot !== bright))
  }

  trail(moved: number[]): void {
    const among = new Set(moved)

    for (const [bright, by] of this.links) {
      const normal = bright - 8

      if (among.has(bright) && !among.has(normal)) {
        this.unlink(bright)
      } else if (among.has(normal) && !among.has(bright)) {
        this.lay(bright, following(this.lchAt(normal), by))
      }
    }
  }

  private lchs(): Oklch[] {
    return this.list.map((hex) => this.lchOf(hex))
  }
}
