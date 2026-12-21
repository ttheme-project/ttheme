import { backdropTone, type Colors } from '../core/backdrop-tone.ts'
import type { Hex } from '../core/color.ts'
import { type Canvas, encodeRgb, encodeRgba, flatten, type Rgba, transparency } from '../core/png.ts'
import { POSITIONS, type SharedPicture } from '../core/theme.ts'
import { DEFAULT_POSITION } from './backdrop.ts'
import type { ProfileBackground } from './conf.ts'
import { canvasFor, inked, tryOn } from './drawing.ts'

export function pictureUri(png: Uint8Array): string {
  return `data:image/png;base64,${Buffer.from(png).toString('base64')}`
}

export function installedLayer(
  source: Rgba,
  picture: ProfileBackground,
  background: Hex,
  width: number,
  height: number,
): string {
  const canvas: Canvas = canvasFor(source.width, source.height, picture, { width, height })

  return pictureUri(encodeRgb(flatten(source, background, picture.opacity, canvas)))
}

export function sharedLayer(
  source: Rgba,
  colors: Colors,
  shared: SharedPicture,
  width: number,
  height: number,
): string {
  const at = (POSITIONS as readonly string[]).indexOf(shared.position ?? DEFAULT_POSITION) + 1 || 5

  const { image } = tryOn(
    inked(source, false, true),
    colors,
    backdropTone(colors),
    width,
    height,
    0,
    {
      size: shared.size ?? 'fill',
      at,
      ...(shared.strength === undefined || transparency(source) === 0 ? {} : { scale: shared.strength }),
    },
    'original',
  )

  return pictureUri(encodeRgba(image))
}
