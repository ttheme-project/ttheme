import { siCreativecommons, siDeviantart, type SimpleIcon, siPixiv, siX } from 'simple-icons'
import { BUILTIN, type Theme } from '@/lib/themes'

export interface CastMember {
  name: string
  marketplace?: string
  face: number
  scale: number
  ink: readonly [number, number]
}

const SHEET = 1410

export const CAST: readonly CastMember[] = [
  { name: 'hatsune-miku', face: 1061 / 756, scale: 1, ink: [426, 1388] },
  { name: 'femme-soule', face: 770 / 756, scale: 1, ink: [455, 1385] },
  { name: 'usanuko', marketplace: 'kecan0406@bemani', face: 883 / 756, scale: 1, ink: [442, 1410] },
  { name: 'souryuu-asuka-langley', face: 930 / 756, scale: 1, ink: [521, 1311] },
  { name: 'izumi-konata', face: 935 / 756, scale: 1, ink: [277, 1367] },
  { name: 'hakurei-reimu', face: 915 / 756, scale: 1, ink: [434, 1381] },
  { name: 'kochiya-sanae', face: 987 / 756, scale: 1, ink: [499, 1382] },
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
  {
    name: 'usanuko',
    who: 'Usanuko',
    verb: 'Art by',
    artist: 'jaguarsee',
    handle: 'jaguarsee',
    profile: 'https://www.pixiv.net/users/66547911',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siPixiv,
    post: 'https://www.pixiv.net/artworks/108479415',
    license: null,
    after: null,
    fanWork: {
      work: "pop'n music",
      notice: "本作品は『pop'n music』の二次創作です。",
    },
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
    name: 'hakurei-reimu',
    who: 'Hakurei Reimu',
    verb: 'Art by',
    artist: null,
    handle: '夹子hasami',
    profile: 'https://www.pixiv.net/users/9835494',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siPixiv,
    post: 'https://www.pixiv.net/artworks/109125499',
    license: null,
    after: null,
    fanWork: {
      work: 'Touhou Project',
      notice: '本作品は『東方Project』の二次創作です。',
    },
  },
  {
    name: 'kochiya-sanae',
    who: 'Kochiya Sanae',
    verb: 'Art by',
    artist: null,
    handle: '@SSm82048039',
    profile: 'https://x.com/SSm82048039',
    japanese: false,
    namedOnLanding: true,
    siteIcon: siPixiv,
    post: 'https://www.pixiv.net/artworks/108737159',
    license: null,
    after: null,
    fanWork: {
      work: 'Touhou Project',
      notice: '本作品は『東方Project』の二次創作です。',
    },
  },
]

export function inkStyle(name: string): string {
  const [from, to] = CAST.find((member) => member.name === name)?.ink ?? [0, SHEET]
  const scale = 100 / (to - from)

  return `width:${(SHEET * scale).toFixed(2)}%;left:${(-from * scale).toFixed(2)}%`
}

export function stickerSizes(name: string): string {
  const left = CAST.find((member) => member.name === name)?.ink[0] ?? 0
  const reach = (SHEET / (SHEET - left)).toFixed(4)

  return `(min-width: 1180px) min(148.4vh, 104.4vw, calc((50vw + min(640px, 50vw - 20px) - 16.25rem) * ${reach})), 199vw`
}

export function stickerSet(stickers: Record<string, string>, name: string): string {
  return `${stickers[name]} 1410w, ${stickers[`${name}-1.5x`]} 2115w, ${stickers[`${name}-2x`]} 2820w`
}

export function castOf(themes: readonly Theme[]): Theme[] {
  return CAST.flatMap(
    (member) =>
      themes.find((theme) => theme.name === member.name && theme.marketplace === (member.marketplace ?? BUILTIN)) ?? [],
  )
}

export function isCast(name: string): boolean {
  return CAST.some((member) => member.name === name)
}
