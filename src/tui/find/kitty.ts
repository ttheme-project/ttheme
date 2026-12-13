import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { graphic } from '../../terminals/graphics.ts'
import type { Placement } from './types.ts'

export function transmit(p: Placement, files = true): string | undefined {
  if (files) {
    return `\x1b_Ga=t,t=f,f=100,i=${p.id},q=2;${Buffer.from(p.path).toString('base64')}\x1b\\`
  }

  let data: string

  try {
    data = readFileSync(p.path).toString('base64')
  } catch {
    return undefined
  }

  return graphic(`a=t,f=100,i=${p.id}`, data)
}

export function place(p: Placement, cell: { w: number; h: number }): string {
  const crop = p.crop === undefined ? '' : `,x=0,y=${p.crop * cell.h},w=${p.cols * cell.w},h=${p.rows * cell.h}`

  return `\x1b[${p.row + 1};${p.col + 1}H\x1b_Ga=p,i=${p.id},p=${p.id}${crop},c=${p.cols},r=${p.rows},C=1,z=${p.z},q=2\x1b\\`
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
