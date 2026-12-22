import type { PropsWithChildren } from '@kitajs/html'
import { Plus } from 'lucide'
import { LinkButton } from '@/components/ui/button'
import { Empty, EmptyActions, EmptyFace, EmptyTitle } from '@/components/ui/empty'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import { type FoundCast, type FoundMember, nativeLang } from '@/lib/found'
import { Icon, NewTab } from '@/lib/icons'
import { makePath } from '@/lib/names'
import { cn } from '@/lib/utils'
import { paletteNameOf, requestUrl } from '../../src/core/names.ts'
import { SlotArt } from './work-art'

export const CIRCLE = 'relative grid size-24 place-items-center overflow-hidden rounded-full max-sm:size-19'

const CAST =
  'relative flex flex-wrap gap-x-5.5 gap-y-5 max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-5 max-sm:flex-nowrap max-sm:gap-x-3.5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pt-1.5 max-sm:pb-6'

const NOTE = 'text-soft-foreground'

export function CastRow({ children }: PropsWithChildren) {
  return (
    <ScrollArea axis="x" corners="inset" class="max-sm:-mx-5">
      <ul class={CAST}>{children}</ul>
    </ScrollArea>
  )
}

export function Member({ member, lang }: { member: FoundCast; lang: string | null }) {
  return (
    <li class="grid w-27 flex-none max-sm:w-21 max-sm:snap-start">
      <a
        href={makePath(paletteNameOf(member.name) ?? null)}
        data-member
        class="group/who grid content-start justify-items-center gap-2 text-center outline-none transition-opacity duration-200 data-dim:opacity-45"
      >
        <span
          class={cn(
            CIRCLE,
            'bg-muted transition-[translate,box-shadow] duration-200 group-focus-visible/who:ring-2 group-focus-visible/who:ring-ring group-focus-visible/who:ring-offset-2 group-focus-visible/who:ring-offset-background motion-safe:group-hover/who:-translate-y-0.5',
          )}
        >
          <SlotArt picture={member.picture} />
        </span>
        <span class="grid w-full min-w-0 justify-items-center gap-px">
          <b class="flex max-w-full min-w-0 items-center gap-1 font-display text-base leading-snug font-extrabold transition-colors group-hover/who:text-primary">
            <span translate="no" class="min-w-0 text-balance wrap-break-word" safe>
              {member.name}
            </span>
          </b>
          {member.native === null ? null : (
            <small
              translate="no"
              lang={nativeLang(member.native, lang) ?? undefined}
              class="max-w-full truncate font-display text-xs font-extrabold text-muted-foreground"
              safe
            >
              {member.native}
            </small>
          )}
          <small class="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Icon node={Plus} class="size-3" />
            Make a palette
          </small>
        </span>
      </a>
    </li>
  )
}

function Holding({ member, palette }: { member: FoundCast; palette: string }) {
  return (
    <li class="grid w-27 flex-none max-sm:w-21 max-sm:snap-start">
      <button
        type="button"
        data-who={palette}
        aria-pressed="false"
        class="group/who grid content-start justify-items-center gap-2 text-center outline-none transition-opacity duration-200 data-dim:opacity-45"
      >
        <span
          class={cn(
            CIRCLE,
            'bg-muted transition-[translate,box-shadow] duration-200 group-focus-visible/who:ring-2 group-focus-visible/who:ring-ring group-focus-visible/who:ring-offset-2 group-focus-visible/who:ring-offset-background group-aria-pressed/who:ring-2 group-aria-pressed/who:ring-primary group-aria-pressed/who:ring-offset-2 group-aria-pressed/who:ring-offset-background motion-safe:group-hover/who:-translate-y-0.5',
          )}
        >
          <SlotArt picture={member.picture} />
        </span>
        <span class="grid w-full min-w-0 justify-items-center gap-px">
          <b class="flex max-w-full min-w-0 items-center font-display text-base leading-snug font-extrabold transition-colors group-hover/who:text-primary">
            <span translate="no" class="min-w-0 text-balance wrap-break-word" safe>
              {palette}
            </span>
          </b>
          {member.name === palette ? null : (
            <small
              translate="no"
              class="max-w-full truncate font-display text-xs font-extrabold text-muted-foreground"
              safe
            >
              {member.name}
            </small>
          )}
        </span>
      </button>
    </li>
  )
}

export function CastSearch({ id, work, lang }: { id: string; work: string; lang: string | null }) {
  return (
    <cast-search data-work={id} data-name={work} data-lang={lang ?? ''} class="grid grid-cols-[minmax(0,1fr)] gap-4.5">
      <search class="max-w-[420px]">
        <SearchField size="lg" name="cast" placeholder="Find another character" aria-label="find another character" />
      </search>
      <div data-found class="grid grid-cols-[minmax(0,1fr)] gap-3.5" />
    </cast-search>
  )
}

export function CastAsking({ query }: { query: string }) {
  return (
    <p class={NOTE}>
      Looking up{' '}
      <span translate="no" safe>
        “{query}”
      </span>
      …
    </p>
  )
}

export function CastFailed() {
  return <p class={NOTE}>The name lookup did not answer — try again in a moment.</p>
}

export function CastFound({
  cast,
  query,
  work,
  lang,
}: {
  cast: FoundMember[]
  query: string
  work: string
  lang: string | null
}) {
  if (cast.length > 0) {
    return (
      <CastRow>
        {cast.map((member) =>
          member.palette === null ? (
            <Member member={member} lang={lang} />
          ) : (
            <Holding member={member} palette={member.palette} />
          ),
        )}
      </CastRow>
    )
  }

  return (
    <Empty size="block">
      <EmptyTitle>
        No{' '}
        <span translate="no" safe>
          “{query}”
        </span>{' '}
        among the characters of{' '}
        <span translate="no" safe>
          {work}
        </span>{' '}
        <EmptyFace />
      </EmptyTitle>
      <EmptyActions>
        <LinkButton variant="outline" size="sm" href={requestUrl(`${query}, ${work}`)} target="_blank" rel="noopener">
          Request a character
          <NewTab />
        </LinkButton>
      </EmptyActions>
    </Empty>
  )
}
