import type { PropsWithChildren } from '@kitajs/html'
import { CREDITS_PATH } from '@/lib/art'
import type { Facts } from '@/lib/facts'
import { BrandIcon, NewTab } from '@/lib/icons'
import { inkStyle, STICKER_CREDITS, type StickerCredit } from '@/lib/lead-cast'
import { FOOT_LOGO, PICTURE_SOURCES, type PictureSource } from '@/lib/picture-sources'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

const CC_BY_SA = 'https://creativecommons.org/licenses/by-sa/4.0/'

function Out({ href, children }: PropsWithChildren<{ href: string }>) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      class="inline-flex items-center gap-1 rounded-sm text-soft-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
      <NewTab class="size-3" />
    </a>
  )
}

function Sticker({ credit, src }: { credit: StickerCredit; src: string | undefined }) {
  return (
    <li class="grid grid-cols-[6.5rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-5 border-b sm:row-span-3 sm:grid-cols-[minmax(0,1fr)] sm:grid-rows-subgrid sm:border-b-0 sm:pb-5">
      <span aria-hidden="true" class="relative row-span-2 aspect-square self-end sm:row-span-1 sm:border-b">
        <img src={src} alt="" decoding="async" class="absolute bottom-0 max-w-none" style={inkStyle(credit.name)} />
      </span>
      <b translate="no" class="pt-3.5 font-display text-base leading-tight font-extrabold text-balance" safe>
        {credit.who}
      </b>
      <div class="grid content-start justify-items-start gap-1 pt-1.5 text-sm text-muted-foreground max-sm:pb-4">
        <span class="flex flex-wrap items-baseline gap-x-2">
          {credit.artist === null ? null : (
            <span lang={credit.japanese ? 'ja' : undefined} translate="no" safe>
              {credit.artist}
            </span>
          )}
          <Out href={credit.profile}>
            {credit.post === null ? <BrandIcon icon={credit.siteIcon} class="size-3 flex-none" /> : null}
            <span class="font-medium text-foreground" translate="no" safe>
              {credit.handle}
            </span>
          </Out>
        </span>
        {credit.post === null ? null : (
          <Out href={credit.post}>
            <BrandIcon icon={credit.siteIcon} class="size-3 flex-none" />
            <span>Original post</span>
          </Out>
        )}
        {credit.license === null ? null : (
          <Out href={credit.license.url}>
            <BrandIcon icon={credit.license.icon} class="size-3 flex-none" />
            <span class="sr-only" safe>{`${credit.license.brand} `}</span>
            <span safe>{credit.license.terms}</span>
          </Out>
        )}
        {credit.after === null ? null : (
          <span class="text-xs text-pretty">
            After the{' '}
            <span class="font-medium text-soft-foreground" translate="no" safe>
              {credit.after.work}
            </span>{' '}
            cover
          </span>
        )}
        {credit.fanWork === null ? null : (
          <span class="text-xs text-pretty">
            A fan work of{' '}
            <span class="font-medium text-soft-foreground" translate="no" safe>
              {credit.fanWork.work}
            </span>
            <span lang="ja" class="block text-2xs" safe>
              {credit.fanWork.notice}
            </span>
          </span>
        )}
      </div>
    </li>
  )
}

const SOURCE = 'grid content-start justify-items-start gap-2 border-b py-5'

const SOURCE_NAME =
  'inline-flex items-center gap-2 rounded-sm font-display text-display-sm font-black transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring'

function Source({ source }: { source: PictureSource }) {
  return (
    <li class={SOURCE}>
      <a href={source.home} target="_blank" rel="noopener" class={SOURCE_NAME}>
        {source.icon === null ? null : <BrandIcon icon={source.icon} class="size-5 flex-none" />}
        <span translate="no" safe>
          {source.name}
        </span>
        <NewTab class="size-3.5" />
      </a>
      <p class="text-sm text-pretty text-soft-foreground" safe>
        {source.what}
      </p>
      {source.notice === null ? null : (
        <p class="text-xs text-pretty text-muted-foreground" safe>
          {source.notice}
        </p>
      )}
    </li>
  )
}

export function Credits({ facts, stickers }: { facts: Facts; stickers: Record<string, string> }) {
  return (
    <div class="flex min-h-dvh flex-col">
      <SiteHeader current="" facts={facts} />
      <main
        id="content"
        class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)] gap-12 pt-4 pb-24 max-sm:gap-10"
      >
        <div class="grid items-end gap-x-10 gap-y-3 lg:grid-cols-[minmax(0,1fr)_30rem]">
          <h1 class="font-display text-display-xl font-black">Credits</h1>
          <p class="text-pretty text-soft-foreground">
            Where the pictures on this site come from. Each one is shown from its source's own servers, and ttheme keeps
            none of them but the landing's stickers and the terminals' logos.
          </p>
        </div>
        <section
          aria-labelledby="stickers"
          class="-mx-5 grid grid-cols-[minmax(0,1fr)] gap-4 overflow-x-clip px-5 sm:gap-1"
        >
          <ul class="grid grid-cols-[minmax(0,1fr)] gap-x-5 max-sm:border-t sm:grid-cols-4 lg:grid-cols-7">
            {STICKER_CREDITS.map((credit) => (
              <Sticker credit={credit} src={stickers[credit.name]} />
            ))}
          </ul>
          <h2 id="stickers" class="text-sm font-normal text-soft-foreground">
            The landing's stickers, cut out of these pictures and kept with the site.
          </h2>
        </section>
        <section aria-labelledby="sources" class="grid grid-cols-[minmax(0,1fr)] gap-5">
          <h2 id="sources" class="font-display text-display-md font-black">
            Picture sources
          </h2>
          <ul class="grid gap-x-10 border-t sm:grid-cols-2 lg:grid-cols-4">
            {PICTURE_SOURCES.map((source) => (
              <Source source={source} />
            ))}
            <li class={SOURCE}>
              <h3 class="font-display text-display-sm font-black">foot's logo</h3>
              <p class="text-sm text-pretty text-soft-foreground">
                In the list of terminals, kept with the site as it was drawn.
              </p>
              <p class="text-xs text-pretty text-muted-foreground">
                By{' '}
                <span class="font-medium text-foreground" translate="no">
                  Lennard Hofmann
                </span>
                , after a footprint drawing on freesvg.org, from{' '}
                <Out href={FOOT_LOGO}>
                  <span>foot's repository</span>
                </Out>
                ,{' '}
                <Out href={CC_BY_SA}>
                  <span>CC BY-SA 4.0</span>
                </Out>
              </p>
            </li>
          </ul>
        </section>
      </main>
      <SiteFooter facts={facts} current={CREDITS_PATH} />
    </div>
  )
}
