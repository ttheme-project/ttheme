import listed from '@/contributors.json' with { type: 'json' }

export interface Thanked {
  login: string
  name: string
  id: number
}

const LISTED: readonly Pick<Thanked, 'login' | 'id'>[] = listed

export const NAMED_BY: Thanked = { login: 'jbrooksuk', name: 'James Brooks', id: 246103 }

export const CONTRIBUTORS: readonly Thanked[] = LISTED.map(({ login, id }) => ({ login, name: login, id }))

export function avatarOf(person: Thanked, size: number): string {
  return `https://avatars.githubusercontent.com/u/${person.id}?s=${size * 2}&v=4`
}

export function profileOf(person: Thanked): string {
  return `https://github.com/${person.login}`
}
