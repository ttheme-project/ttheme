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

export function imageUnknownAction(action: string): string {
  return `unknown image action ${action}, one of show, drop, original, tone or tuned`
}

export function imageCanvasUsage(): string {
  return 'a canvas is <width>x<height> and a place <width>x<height>+<x>+<y>'
}

export function imageFlattenUsage(): string {
  return 'flatten needs a #rrggbb background and an opacity from 0 to 1'
}
