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

export function leftOut(sites: string): string {
  return `${sites} is off, its own tab asks for your account`
}

export function accountTitle(site: string): string {
  return `Connect ${site}`
}

export function lookingUp(site: string): string {
  return `Looking on ${site}…`
}

export function foundWho(id: string, joined: string): string {
  return `#${id}${joined ? `  joined ${joined}` : ''}`
}

export function noneNamed(site: string, name: string): string {
  return `No ${site} account is named ${name}`
}

export function noneNumbered(site: string, id: string): string {
  return `No ${site} account has number ${id}`
}

export function lookupWalled(site: string): string {
  return `${site} stops the lookup, paste your number or profile link`
}

export function profileLink(site: string, host: string): string {
  return `${site} profile (${host})`
}

export function accountExample(): string {
  return 'e.g. your_name, 123456 or your profile link'
}

export function noticeLink(site: string, url: string): string {
  return `Why ${site} asks (forum #${url.split('/').at(-1) ?? ''})`
}

export function forgotName(): string {
  return 'Forgot your name?'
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

export function noCredit(): string {
  return 'This picture names no artist and no page'
}

export function copiedCredit(how: Copied): string {
  return copiedTo('the artist credit', how, allowClipboard())
}
