import type { EdgeBlock } from '../core/picture-panel.ts'

export function imageShowNeedsKey(): string {
  return 'image show needs the picture to show'
}

export function imageShown(name: string, at: number, of: number, key: string): string {
  return `Background  ${name} ${at}/${of} ${key}`
}

export function imageDropped(name: string, key: string, left: number): string {
  return `Background  ${name} removed ${key}, ${left} left`
}

export function imageColored(name: string, key: string, coloring: 'tone' | 'original'): string {
  return `Background  ${name} ${key} ${coloring === 'tone' ? 'tinted' : 'in its own colors'}`
}

export function imageEdged(name: string, key: string, edge: 'whole' | 'cut' | 'sticker' | 'follow'): string {
  const how =
    edge === 'whole'
      ? 'whole, with its own background'
      : edge === 'cut'
        ? 'cut out'
        : edge === 'sticker'
          ? 'cut out with a white edge'
          : 'following the Sticker setting'

  return `Background  ${name} ${key} ${how}`
}

export function imageUnknownAction(action: string): string {
  return `unknown image action ${action}, one of show, drop, original, tone, whole, cut, sticker, follow or tuned`
}

export function edgeBlocked(why: EdgeBlock): string {
  switch (why) {
    case 'bare':
      return 'It came without a background, so original looks the same as cut'
    case 'uncut':
      return 'Cutting out needs macOS 14 or later'
    case 'off':
      return "Remove background is off in find's filters"
    case 'failed':
      return 'Vision did not run on this Mac, so it could not be cut out'
    case 'empty':
      return 'Vision found no subject to cut out of it'
    case 'partial':
      return 'It is partly see-through, so find kept it as it came'
    case 'fills':
      return 'It fills the window, so it takes no white edge'
  }
}

export function imageCanvasUsage(): string {
  return 'a canvas is <width>x<height> and a place <width>x<height>+<x>+<y>'
}

export function imageFlattenUsage(): string {
  return 'flatten needs a #rrggbb background and an opacity from 0 to 1'
}
