import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { graphic } from '../terminals/graphics.ts'

export function transmit(p: Placement, files = true): string | undefined {
  if (files) {
    return `\x1b_Ga=t,t=f,f=100,i=${p.id},q=2;${Buffer.from(p.path).toString('base64')}\x1b\\`
  }

  let png: Buffer

  try {
    png = readFileSync(p.path)
  } catch {
    return undefined
  }

  return sendPng(p.id, png)
}

export function sendPng(id: number, png: Buffer): string {
  return graphic(`a=t,f=100,i=${id}`, png.toString('base64'))
}

export function place(p: Placement, cell: { w: number; h: number }): string {
  const crop = p.crop === undefined ? '' : `,x=0,y=${p.crop * cell.h},w=${p.cols * cell.w},h=${p.rows * cell.h}`

  return placeAt(p.id, p, p.z, crop)
}

export function placeAt(
  id: number,
  box: { row: number; col: number; cols: number; rows: number },
  z: number,
  crop = '',
): string {
  return `\x1b[${box.row + 1};${box.col + 1}H\x1b_Ga=p,i=${id},p=${id}${crop},c=${box.cols},r=${box.rows},C=1,z=${z},q=2\x1b\\`
}

export function pngSize(path: string): { width: number; height: number } | undefined {
  try {
    const fd = openSync(path, 'r')
    const head = Buffer.alloc(24)
    readSync(fd, head, 0, 24, 0)
    closeSync(fd)

    return head.readUInt32BE(0) === 0x89504e47
      ? { width: head.readUInt32BE(16), height: head.readUInt32BE(20) }
      : undefined
  } catch {
    return undefined
  }
}

export function unplace(id: number): string {
  return `\x1b_Ga=d,d=i,i=${id},p=${id},q=2\x1b\\`
}

export function release(id: number): string {
  return `\x1b_Ga=d,d=I,i=${id},q=2\x1b\\`
}

export const SOLID = 'x=1,y=1,w=1,h=1'

export function solid(id: number, pixel: readonly number[]): string {
  const data = Buffer.from(Array.from({ length: 9 }, () => pixel).flat()).toString('base64')

  return `\x1b_Ga=t,f=${pixel.length * 8},s=3,v=3,i=${id},q=2;${data}\x1b\\`
}

export interface Placement {
  id: number
  path: string
  row: number
  col: number
  cols: number
  rows: number
  crop?: number
  z: number
  at?: number
}
