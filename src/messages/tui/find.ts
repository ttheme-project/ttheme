import { allowClipboard, type Copied, copiedTo } from '../clip.ts'

export function noAnswerInTime(): string {
  return 'no answer in time'
}

export function noCellSize(): string {
  return 'This terminal does not report its cell size, find needs kitty graphics'
}

export function slowToSend(site: string, unranked: boolean): string {
  return `${site} is slow to send previews${unranked ? ', so its pictures are not ranked by color' : ''}`
}

export function wantsAccount(site: string, wants: string): string {
  return `${site} wants ${wants}, a sets it`
}

export function accountTitle(site: string, wants: string): string {
  return `${site} wants ${wants}`
}

export function noPost(site: string, id: number): string {
  return `${site} has no post ${id}`
}

export function noTagOn(palette: string, sites: string): string {
  return `${palette} has no tag on ${sites}`
}

export function tryingTwin(site: string, id: number): string {
  return `Trying ${site} ${id}, the same picture with a transparent background`
}

export function alreadyQueued(): string {
  return 'Already in the queue'
}

export function savedBackground(palette: string, by: string, site: string, id: number, framing: string): string {
  return `Background  ${palette} ← ${by}${site} ${id}${framing}`
}

export function installFailed(site: string, id: number, why: string): string {
  return `${site} ${id}: ${why}`
}

export function notAValue(label: string): string {
  return `Not a value ${label} takes`
}

export function tagBudget(site: string, budget: number, left: string): string {
  return `${site} takes ${budget} tags, ${left} left out`
}

export function tagCount(site: string, count: number, left: string): string {
  return `${site} takes ${count} tag${count === 1 ? '' : 's'}, ${left} left out`
}

export function orsNames(site: string): string {
  return `${site} ORs the names, so cutouts are told by the file`
}

export function keepsNoScore(site: string): string {
  return `${site} keeps no score`
}

export function fileTypeOnlyWhereHeld(site: string): string {
  return `${site} names a file type only where danbooru holds the file`
}

export function noCredit(): string {
  return 'This picture names no artist and no page'
}

export function copiedCredit(how: Copied): string {
  return copiedTo('the artist credit', how, allowClipboard())
}
