export interface Thanked {
  login: string
  name: string
  id: number
}

export type Credited = Pick<Thanked, 'login' | 'id'>

export const NAMED_BY: Thanked = { login: 'jbrooksuk', name: 'James Brooks', id: 246103 }

export function avatarOf(person: Thanked, size: number): string {
  return `https://avatars.githubusercontent.com/u/${person.id}?s=${size * 2}&v=4`
}

export function profileOf(person: Thanked): string {
  return `https://github.com/${person.login}`
}
