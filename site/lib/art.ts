import type { KeyArt } from '@kecan0406/aninames/pictures'

export type { KeyArt }

export interface WorkArt {
  art: KeyArt | null
  cast: Record<string, string>
}

export type Art = Record<string, WorkArt>

export const CREDITS_PATH = '/credits'

export const TMDB_HOME = 'https://www.themoviedb.org'

export const ANILIST_HOME = 'https://anilist.co'

export const BANGUMI_HOME = 'https://bgm.tv'

export const STEAM_HOME = 'https://store.steampowered.com'

export const IGDB_HOME = 'https://www.igdb.com'

export const VNDB_HOME = 'https://vndb.org'

export function pictureOf(art: WorkArt | undefined, character: string): string | null {
  return art && Object.hasOwn(art.cast, character) ? (art.cast[character] ?? null) : null
}

const AVATARS: readonly [picture: RegExp, avatar: string][] = [
  [/^(https:\/\/lain\.bgm\.tv)\/r\/\d+(\/pic\/crt)\/l\//, '$1$2/g/'],
  [/^(https:\/\/lain\.bgm\.tv\/r)\/\d+(\/pic\/cover\/l\/)/, '$1/100$2'],
  [/^(https:\/\/api\.bgm\.tv\/v0\/characters\/\d+\/image\?type)=medium$/, '$1=grid'],
  [/^(https:\/\/s4\.anilist\.co\/file\/anilistcdn\/character)\/large\//, '$1/medium/'],
]

export function avatarOf(picture: string): string {
  return AVATARS.reduce((small, [from, to]) => small.replace(from, to), picture)
}
