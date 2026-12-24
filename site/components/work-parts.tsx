import { escapeHtml } from '@kitajs/html'
import { Clock, Layers, Star, Store } from 'lucide'
import { Badge } from '@/components/ui/badge'
import { MeltLink } from '@/components/ui/melt-card'
import type { KeyArt } from '@/lib/art'
import { type Shelf, starCount } from '@/lib/gallery'
import { GitHubStar, Icon } from '@/lib/icons'
import { capitalize, plural } from '@/lib/utils'
import { RepoLink } from './repo-link'
import { TabMouth } from './tab-mark'
import { WorkArt } from './work-art'

export const THUMB_SIZES = '(min-width: 900px) 270px, (min-width: 640px) 33vw, 50vw'

export function LeadStar() {
  return (
    <>
      <Icon node={Star} class="size-3 flex-none fill-current text-primary" />
      <span class="sr-only">, lead</span>
    </>
  )
}

export function MarketBadge({
  builtin,
  variant,
  class: className,
}: {
  builtin: boolean
  variant?: 'outline' | 'glass'
  class?: string
}) {
  return builtin ? (
    <Badge variant={variant} class={className}>
      <Icon node={Layers} />
      Built-in
    </Badge>
  ) : (
    <Badge variant={variant} class={className}>
      <Icon node={Store} />
      Community
    </Badge>
  )
}

export function updatedAt(shelf: Shelf): string | null {
  return shelf.version === null ? shelf.pushedAt : `v${shelf.version}`
}

export function Updated({ at }: { at: string | null }) {
  return at === null ? null : (
    <span class="inline-flex h-7 items-center gap-1.5 text-xs text-muted-foreground">
      <Icon node={Clock} class="size-3.5" />
      Updated
      <b class="font-mono font-normal text-soft-foreground" translate="no" safe>
        {at}
      </b>
    </span>
  )
}

export function Stars({ stars }: { stars: number | null }) {
  return stars === null ? null : (
    <>
      <span aria-hidden="true" class="inline-flex flex-none items-center gap-1 tabular-nums">
        <GitHubStar />
        <span safe>{starCount(stars)}</span>
      </span>
      <span class="sr-only" safe>
        {plural(stars, 'GitHub star')}
      </span>
    </>
  )
}

export function RepoLine({ shelf }: { shelf: Shelf }) {
  return (
    <span class="inline-flex min-w-0 items-center gap-2 font-mono text-xs text-soft-foreground">
      <RepoLink href={shelf.url} repo={shelf.repo} />
      <Stars stars={shelf.stars} />
    </span>
  )
}

export function TileTicks({ colors, at }: { colors: readonly string[]; at: number }) {
  return (
    <>
      {colors.map((color, index) => (
        <TabMouth color={color} on={index === at} />
      ))}
    </>
  )
}

const DOTS = { wide: { most: 9, cut: 7 }, narrow: { most: 6, cut: 4 } }

function PaletteDots({ colors }: { colors: readonly string[] }) {
  const count = colors.length

  const [wide, narrow] = [DOTS.wide, DOTS.narrow].map(({ most, cut }) => (count > most ? cut : count)) as [
    number,
    number,
  ]

  return (
    <span
      data-slot="palette-dots"
      aria-hidden="true"
      class="flex items-center gap-1 transition-opacity duration-150 sm:group-data-scrubbing/thumb:opacity-0"
    >
      {colors.slice(0, wide).map((color, at) => (
        <i class={at < narrow ? undefined : 'max-sm:hidden'} style={`--mark0:${color}`} />
      ))}
      {count > wide ? <span class="max-sm:hidden">+{count - wide}</span> : null}
      {count > narrow ? <span class="sm:hidden">+{count - narrow}</span> : null}
    </span>
  )
}

export function WorkThumb({
  href,
  name,
  native,
  lang,
  dots,
  art,
  facets,
  look,
  focus,
  sizes,
  eager = false,
  also = null,
  led = null,
  original = false,
}: {
  href: string
  name: string
  native: string | null
  led?: string | null
  original?: boolean
  lang: string | null | undefined
  dots: readonly string[]
  art: KeyArt | null
  facets: string
  look?: string
  focus?: string | null
  sizes: string
  eager?: boolean
  also?: string | null
}) {
  return (
    <MeltLink size="tile" href={href} data-tile style={look} class="group/thumb">
      <WorkArt
        art={art}
        facets={facets}
        focus={focus}
        sizes={sizes}
        eager={eager}
        melt
        class="absolute inset-x-0 top-0 -z-10 aspect-[8/5]"
      />
      {also ? (
        <Badge variant="glass" class="absolute top-2 right-2 px-2 py-0.75 font-mono text-2xs">
          {escapeHtml(capitalize(also))}
        </Badge>
      ) : null}
      <span class="relative grid min-w-0 gap-px px-3 pb-3 max-sm:px-2.5 max-sm:pb-2">
        <span
          data-ticks
          aria-hidden="true"
          class="absolute inset-x-3 -top-2.5 flex items-end gap-1 opacity-0 transition-opacity duration-150 group-data-scrubbing/thumb:opacity-100"
        />
        <span
          translate={original ? undefined : 'no'}
          class="truncate font-display text-base leading-snug font-extrabold transition-colors duration-200 group-hover/thumb:text-primary max-sm:text-sm"
          safe
        >
          {name}
        </span>
        <span class="flex min-w-0 items-baseline gap-2">
          {native ? (
            <span
              data-tile-native
              translate="no"
              lang={lang ?? undefined}
              class="min-w-0 flex-1 truncate font-display text-xs font-extrabold text-muted-foreground transition-colors duration-200 max-sm:text-2xs"
              safe
            >
              {native}
            </span>
          ) : led ? (
            <span
              data-tile-native
              class="min-w-0 flex-1 truncate font-display text-xs font-extrabold text-muted-foreground transition-colors duration-200 max-sm:text-2xs"
            >
              Led by{' '}
              <span translate="no" safe>
                {led}
              </span>
            </span>
          ) : null}
          <span
            data-tile-palette
            hidden
            aria-hidden="true"
            translate="no"
            class="min-w-0 flex-1 truncate font-display text-xs font-extrabold text-soft-foreground transition-colors duration-200"
          />
          <span class="ml-auto grid flex-none items-center justify-items-end font-mono text-xs text-muted-foreground transition-colors duration-200 *:col-start-1 *:row-start-1 max-sm:text-2xs">
            {dots.length === 0 ? (
              <span>No palettes of its own</span>
            ) : (
              <>
                <span
                  class="opacity-0 transition-opacity duration-150 group-data-scrubbing/thumb:opacity-100 max-sm:sr-only"
                  safe
                >
                  {plural(dots.length, 'palette')}
                </span>
                <PaletteDots colors={dots} />
              </>
            )}
          </span>
        </span>
      </span>
    </MeltLink>
  )
}
