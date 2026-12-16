import { siCreativecommons, siDeviantart, type SimpleIcon, siX } from 'simple-icons'
import type { Theme } from '@/lib/themes'

export interface CastMember {
  name: string
  face: number
  scale: number
  stand: number
  edge: number
  ink: readonly [number, number]
}

export const CAST: readonly CastMember[] = [
  { name: 'hatsune-miku', face: 1061 / 756, scale: 1, stand: 0.92, edge: 286 / 756, ink: [426, 1388] },
  { name: 'souryuu-asuka-langley', face: 930 / 756, scale: 1, stand: 1, edge: 172 / 756, ink: [521, 1311] },
  { name: 'izumi-konata', face: 935 / 756, scale: 1, stand: 0.887, edge: 95 / 756, ink: [277, 1367] },
  { name: 'femme-soule', face: 770 / 756, scale: 1, stand: 1.1, edge: 120 / 756, ink: [456, 1384] },
]

export interface StickerCredit {
  name: string
  who: string
  verb: string
  artist: string | null
  handle: string
  profile: string
  japanese: boolean
  namedOnLanding: boolean
  siteIcon: SimpleIcon
  post: string | null
  license: { brand: string; icon: SimpleIcon; terms: string; url: string } | null
  after: { work: string } | null
  fanWork: { work: string; notice: string } | null
}

export const STICKER_CREDITS: readonly StickerCredit[] = [
  {
    name: 'hatsune-miku',
    who: 'Hatsune Miku',
    verb: 'Art by',
    artist: 'kz',
    handle: '@majin_kz',
    profile: 'https://x.com/majin_kz',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siX,
    post: null,
    license: null,
    after: null,
    fanWork: null,
  },
  {
    name: 'souryuu-asuka-langley',
    who: 'Souryuu Asuka Langley',
    verb: 'Art by',
    artist: 'kmym',
    handle: '@kmym97457689',
    profile: 'https://x.com/kmym97457689',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siX,
    post: 'https://x.com/kmym97457689/status/2099432694958719085',
    license: null,
    after: null,
    fanWork: null,
  },
  {
    name: 'izumi-konata',
    who: 'Izumi Konata',
    verb: 'Art by',
    artist: null,
    handle: 'lllP3lll',
    profile: 'https://www.deviantart.com/lllp3lll',
    japanese: false,
    namedOnLanding: false,
    siteIcon: siDeviantart,
    post: 'https://www.deviantart.com/lllp3lll/art/Konata-53704375',
    license: {
      brand: 'Creative Commons',
      icon: siCreativecommons,
      terms: 'CC BY-NC-SA 3.0',
      url: 'https://creativecommons.org/licenses/by-nc-sa/3.0/',
    },
    after: { work: "Comp H's Vol.3" },
    fanWork: null,
  },
  {
    name: 'femme-soule',
    who: 'Femme Soule',
    verb: 'Art by',
    artist: 'odyk',
    handle: '@odyknms',
    profile: 'https://x.com/odyknms',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siX,
    post: 'https://x.com/odyknms/status/2051355658323427735',
    license: null,
    after: null,
    fanWork: {
      work: 'PUKEY GODDESS SHOT TRICK',
      notice: '本作品は『PUKEY GODDESS SHOT TRICK』の二次創作です。',
    },
  },
]

export const STICKER_SIZES = '(min-width: 1180px) min(148.4vh, 104.4vw, 1679px), 199vw'

export function stickerSet(stickers: Record<string, string>, name: string): string {
  return `${stickers[name]} 1410w, ${stickers[`${name}-1.5x`]} 2115w, ${stickers[`${name}-2x`]} 2820w`
}

export function castOf(themes: readonly Theme[]): Theme[] {
  return CAST.flatMap((member) => themes.find((theme) => theme.name === member.name) ?? [])
}

export function isCast(name: string): boolean {
  return CAST.some((member) => member.name === name)
}
