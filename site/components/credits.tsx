import type { PropsWithChildren } from '@kitajs/html'
import { siAnilist, siIgdb, type SimpleIcon, siSteam, siThemoviedatabase } from 'simple-icons'
import { ANILIST_HOME, BANGUMI_HOME, CREDITS_PATH, IGDB_HOME, STEAM_HOME, TMDB_HOME, VNDB_HOME } from '@/lib/art'
import type { Facts } from '@/lib/facts'
import { BrandIcon, NewTab } from '@/lib/icons'
import { STICKER_CREDITS } from '@/lib/lead-cast'
import { PageHead } from './page-head'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

interface Source {
  name: string
  home: string
  icon: SimpleIcon | null
  what: string
  notice: string | null
}

const SOURCES: Source[] = [
  {
    name: 'TMDB',
    home: TMDB_HOME,
    icon: siThemoviedatabase,
    what: "The key art behind each work, on the work's page and in the marketplace's search.",
    notice: 'This site uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
  },
  {
    name: 'AniList',
    home: ANILIST_HOME,
    icon: siAnilist,
    what: "A character's picture on a work's page where Bangumi has none, and a work's banner where TMDB has no key art.",
    notice: null,
  },
  {
    name: 'Bangumi',
    home: BANGUMI_HOME,
    icon: null,
    what: "The characters' pictures on a work's page, and a work's cover where it has no key art.",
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

const FOOT_LOGO = 'https://codeberg.org/dnkl/foot/src/branch/master/icons/hicolor/scalable/apps/foot.svg'

function StickerLink({ href, children }: PropsWithChildren<{ href: string }>) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      class="inline-flex items-center gap-1 rounded-sm text-soft-foreground underline underline-offset-4 hover:text-foreground"
    >
      {children}
      <NewTab class="size-3" />
    </a>
  )
}

export function Credits({ facts }: { facts: Facts }) {
  return (
    <div class="ground flex min-h-dvh flex-col">
      <SiteHeader current="" facts={facts} />
      <main
        id="content"
        class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)] gap-6 pt-13 pb-24"
      >
        <PageHead
          title="Credits"
          safeLede="Where the pictures on this site come from. Each one is shown from its source's own servers, and ttheme keeps none of them but the landing's stickers and the terminals' logos."
        />
        <ul class="grid max-w-[68ch] gap-6">
          {SOURCES.map((source) => (
            <li class="grid gap-2 border-t pt-6">
              <a
                href={source.home}
                target="_blank"
                rel="noopener"
                class="inline-flex items-center gap-2 justify-self-start rounded-sm font-display text-display-sm font-black transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              >
                {source.icon === null ? null : <BrandIcon icon={source.icon} class="size-5 flex-none" />}
                <span translate="no" safe>
                  {source.name}
                </span>
                <NewTab class="size-4" />
              </a>
              <p class="text-pretty text-soft-foreground" safe>
                {source.what}
              </p>
              {source.notice === null ? null : (
                <p class="text-sm text-pretty text-muted-foreground" safe>
                  {source.notice}
                </p>
              )}
            </li>
          ))}
          <li class="grid gap-2 border-t pt-6">
            <h2 class="font-display text-display-sm font-black">The landing's stickers</h2>
            <p class="text-pretty text-soft-foreground">
              Cut out of these pictures for the landing and kept with the site.
            </p>
            <ul class="grid gap-1">
              {STICKER_CREDITS.map((credit) => (
                <li class="text-sm text-muted-foreground">
                  <span translate="no" safe>
                    {credit.who}
                  </span>
                  {': '}
                  {credit.artist === null ? null : (
                    <>
                      <span lang={credit.japanese ? 'ja' : undefined} translate="no" safe>
                        {credit.artist}
                      </span>{' '}
                    </>
                  )}
                  <StickerLink href={credit.profile}>
                    <span class="font-medium text-foreground" translate="no" safe>
                      {credit.handle}
                    </span>
                  </StickerLink>{' '}
                  <StickerLink href={credit.post ?? credit.profile}>
                    <BrandIcon icon={credit.siteIcon} class="size-3 flex-none" />
                    <span class="sr-only">{credit.post === null ? 'Profile' : 'Original post'}</span>
                  </StickerLink>
                  {credit.license === null ? null : (
                    <>
                      {', '}
                      <StickerLink href={credit.license.url}>
                        <BrandIcon icon={credit.license.icon} class="size-3 flex-none" />
                        <span class="sr-only" safe>{`${credit.license.brand} `}</span>
                        <span safe>{credit.license.terms}</span>
                      </StickerLink>
                    </>
                  )}
                  {credit.after === null ? null : (
                    <>
                      <span>, after the </span>
                      <span class="font-medium text-foreground" translate="no" safe>
                        {credit.after.work}
                      </span>
                      <span> cover</span>
                    </>
                  )}
                  {credit.fanWork === null ? null : (
                    <>
                      <span>, a fan work of </span>
                      <span class="font-medium text-foreground" translate="no" safe>
                        {credit.fanWork.work}
                      </span>{' '}
                      <span lang="ja" safe>
                        {credit.fanWork.notice}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </li>
          <li class="grid gap-2 border-t pt-6">
            <h2 class="font-display text-display-sm font-black">foot's logo</h2>
            <p class="text-pretty text-soft-foreground">
              In the list of terminals, kept with the site as it was drawn.
            </p>
            <p class="text-sm text-muted-foreground">
              <span>By </span>
              <span class="font-medium text-foreground" translate="no">
                Lennard Hofmann
              </span>
              <span>, after a footprint drawing on freesvg.org, from </span>
              <StickerLink href={FOOT_LOGO}>
                <span>foot's repository</span>
              </StickerLink>
              {', '}
              <StickerLink href="https://creativecommons.org/licenses/by-sa/4.0/">
                <span>CC BY-SA 4.0</span>
              </StickerLink>
            </p>
          </li>
        </ul>
      </main>
      <SiteFooter facts={facts} current={CREDITS_PATH} />
    </div>
  )
}
