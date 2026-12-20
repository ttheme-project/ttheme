import { notchSvg } from '@/lib/brand-art'
import { raster } from '@/lib/raster'
import type { Theme } from '@/lib/themes'

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630

const LINES = ['Use your favorite anime character', 'in your terminal']

export async function cardPng(theme: Theme): Promise<Buffer> {
  const kit = await raster()

  return kit.png(
    notchSvg(kit, theme, {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      ground: 300,
      mark: 172,
      word: 136,
      lines: LINES,
      line: 30,
      gap: 62,
      inset: 94.5,
    }),
  )
}

export function cardAlt(theme: Theme): string {
  return `ttheme: use your favorite anime character in your terminal, in the colors of ${theme.name}`
}
