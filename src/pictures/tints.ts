import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { backdropTone, type Colors } from '../core/backdrop-tone.ts'
import type { Hex } from '../core/color.ts'
import { need } from '../core/need.ts'
import { alphaOf, decodePng, encodeMask, retone } from '../core/png.ts'
import type { Picture } from './store.ts'
import { coloringOf } from './store.ts'

const HELD = 6

export class Tints {
  private dir: string | undefined
  private readonly made: string[] = []

  of(image: string, tone: Hex): string {
    this.dir ??= mkdtempSync(join(tmpdir(), 'ttheme-tint-'))
    const out = join(this.dir, `${basename(image, '.png')}.${tone.slice(1).toLowerCase()}.png`)

    if (!existsSync(out)) {
      const bytes = new Uint8Array(readFileSync(image))
      writeFileSync(out, retone(bytes, tone) ?? encodeMask(alphaOf(decodePng(bytes)), tone))
      this.made.push(out)

      while (this.made.length > HELD) {
        rmSync(need(this.made.shift(), 'a tinted picture'), { force: true })
      }
    }

    return out
  }

  clear(): void {
    if (this.dir) {
      rmSync(this.dir, { recursive: true, force: true })
    }

    this.dir = undefined
    this.made.length = 0
  }
}

export function drafted(picture: Picture, image: string, colors: Colors, tints: Tints): string {
  if (coloringOf(picture) === 'original') {
    return image
  }

  const tone = backdropTone(colors)

  return tone.color === picture.tone ? image : tints.of(image, tone.color)
}

export function pictureOf(pictures: readonly Picture[], image: string): Picture | undefined {
  const file = basename(image)

  return pictures.find((picture) => file.startsWith(`${picture.stem}.`) || file.startsWith(`${picture.stem}@`))
}
