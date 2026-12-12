function pictures(count: number): string {
  return `${count} background picture${count === 1 ? '' : 's'}`
}

export function redrawing(count: number, ownColors: boolean, blur: number): string {
  const how = ownColors ? `in ${count === 1 ? 'its' : 'their'} own colors` : 'again'

  return `Drawing ${pictures(count)} ${how}${blur ? `  blur ${blur}px` : ''}`
}

export function redrawLeft(name: string, key: string, reason: string | undefined): string {
  return `  ▢ ${name} ${key}, ${reason ?? 'no original to draw it from'}, left as it was`
}

export function redrawNoPicture(name: string, key: string | undefined): string {
  return `${name} has no picture ${key ?? 'shown'}`
}

export function redrawNoPalette(name: string): string {
  return `no palette called ${name}`
}

export function redrawNoOriginal(name: string, key: string): string {
  return `${name} ${key} has no original to draw it from`
}

export function redrawNoCut(name: string, key: string): string {
  return `${name} ${key} could not be cut out here`
}

export function redrawNoSubject(name: string, key: string): string {
  return `${name} ${key} has no subject Vision can cut out`
}

export function redrawVisionFailed(name: string, key: string, reason: string): string {
  return `${name} ${key} could not be cut out: Vision did not run on this Mac (${reason})`
}
