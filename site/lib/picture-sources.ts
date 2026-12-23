import { siAnilist, siIgdb, type SimpleIcon, siSteam, siThemoviedatabase } from 'simple-icons'
import { ANILIST_HOME, BANGUMI_HOME, IGDB_HOME, STEAM_HOME, TMDB_HOME, VNDB_HOME } from '@/lib/art'

export interface PictureSource {
  name: string
  home: string
  icon: SimpleIcon | null
  what: string
  notice: string | null
}

export const PICTURE_SOURCES: readonly PictureSource[] = [
  {
    name: 'TMDB',
    home: TMDB_HOME,
    icon: siThemoviedatabase,
    what: "The key art behind each work, on the work's page, in Browse and in the search.",
    notice: 'This site uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
  },
  {
    name: 'AniList',
    home: ANILIST_HOME,
    icon: siAnilist,
    what: "A character's picture on a work's page and in the search where Bangumi has none, and a work's banner where TMDB has no key art.",
    notice: null,
  },
  {
    name: 'Bangumi',
    home: BANGUMI_HOME,
    icon: null,
    what: "The characters' pictures on a work's page and in the search, and a work's cover where it has no key art.",
    notice: null,
  },
  {
    name: 'Steam',
    home: STEAM_HOME,
    icon: siSteam,
    what: "A game's key art on its page, where neither TMDB nor AniList has a picture of it.",
    notice: null,
  },
  {
    name: 'IGDB',
    home: IGDB_HOME,
    icon: siIgdb,
    what: "A game's key art where Steam has none either.",
    notice: null,
  },
  {
    name: 'VNDB',
    home: VNDB_HOME,
    icon: null,
    what: "A visual novel's key art where no source above has one: a game scene, else its cover, none that VNDB rates explicit.",
    notice: null,
  },
  {
    name: 'Crypton Future Media',
    home: 'https://piapro.net/intl/en.html',
    icon: null,
    what: 'Hatsune Miku, Kagamine Rin, Kagamine Len, Megurine Luka, MEIKO and KAITO, whose pictures are shared under CC BY-NC.',
    notice: '© Crypton Future Media, INC. www.piapro.net',
  },
]

export const FOOT_LOGO = 'https://codeberg.org/dnkl/foot/src/branch/master/icons/hicolor/scalable/apps/foot.svg'
