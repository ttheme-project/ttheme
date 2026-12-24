import type { PropsWithChildren } from '@kitajs/html'
import { Plus } from 'lucide'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import { type FoundCast, nativeLang } from '@/lib/found'
import { palettePath } from '@/lib/gallery'
import { Icon, NewTab } from '@/lib/icons'
import { markColors, markStyle } from '@/lib/marks'
import { makePath } from '@/lib/names'
import type { CastPick } from '@/lib/works'
import { paletteNameOf, requestUrl } from '../../src/core/names.ts'
import { SlotArt } from './work-art'
import { LeadStar } from './work-parts'

export function CastList({ children, ...props }: PropsWithChildren<Omit<JSX.HtmlTag, 'class'>>) {
  return (
    <ScrollArea axis="x" corners="inset" class="-mx-5 side:mx-0">
      <ul {...props} data-slot="cast-list">
        {children}
      </ul>
    </ScrollArea>
  )
}

export function PickRow({
  pick: { slot, theme },
  market,
  current,
}: {
  pick: CastPick
  market: boolean
  current: boolean
}) {
  const names = [slot.id, theme.name, slot.native, ...(theme.character?.native ?? [])].filter(Boolean)
  const about = [slot.native, market ? theme.marketplace : null].filter(Boolean).join(', ')

  return (
    <li data-names={names.join(' ').toLowerCase()}>
      <a
        href={palettePath(theme)}
        data-slot="cast-row"
        data-pick={theme.id}
        data-from={theme.marketplace}
        data-who={slot.id}
        aria-current={current ? 'true' : undefined}
        class="badge-check"
        style={markStyle(markColors(theme))}
      >
        <span data-face>
          <SlotArt picture={slot.picture} tones={slot.tones} />
        </span>
        <span data-words>
          <b>
            <span translate="no" safe>
              {theme.name}
            </span>
            {slot.lead ? <LeadStar /> : null}
          </b>
          {about ? (
            <small translate="no" lang={market ? undefined : (slot.lang ?? undefined)} safe>
              {about}
            </small>
          ) : null}
        </span>
      </a>
    </li>
  )
}

export function Member({ member, lang, found = false }: { member: FoundCast; lang: string | null; found?: boolean }) {
  return (
    <li
      data-names={[member.name, member.native].filter(Boolean).join(' ').toLowerCase()}
      data-member={member.name}
      data-found={found}
    >
      <a href={makePath(paletteNameOf(member.name) ?? null)} data-slot="cast-row">
        <span data-face>
          <SlotArt picture={member.picture} />
        </span>
        <span data-words>
          <b>
            <span translate="no" safe>
              {member.name}
            </span>
          </b>
          {member.native === null ? null : (
            <small translate="no" lang={nativeLang(member.native, lang) ?? undefined} class="side:hidden" safe>
              {member.native}
            </small>
          )}
          <span data-make>
            <Icon node={Plus} />
            Make <span class="side:hidden">one</span>
            <span class="hidden side:inline">a palette</span>
          </span>
        </span>
      </a>
    </li>
  )
}

export function Request({ work }: { work: string }) {
  return (
    <li data-request>
      <a href={requestUrl(work)} target="_blank" rel="noopener" data-slot="cast-row">
        <span data-face>
          <Icon node={Plus} class="size-5.5 side:size-4" />
        </span>
        <span class="text-sm font-medium text-soft-foreground transition-colors in-[a:hover]:text-foreground">
          Request a character
          <NewTab class="ml-1.5 inline-block size-3 align-baseline" />
        </span>
      </a>
    </li>
  )
}

export function CastHead({ count }: { count: number }) {
  return (
    <div class="flex items-center justify-between gap-4 side:grid side:grid-cols-[minmax(0,1fr)] side:gap-2.5 side:pt-1">
      <h2
        id="characters"
        class="flex flex-none items-baseline gap-2 text-2xs font-bold tracking-caps text-muted-foreground uppercase side:px-2.5"
      >
        Characters <span class="font-mono font-normal tracking-normal">{count}</span>
      </h2>
      <search class="w-full max-w-56 side:max-w-none">
        <SearchField size="md" name="cast" placeholder="Find a character" aria-label="find a character" />
      </search>
    </div>
  )
}

export function CastAsking({ query }: { query: string }) {
  return (
    <span>
      Looking up{' '}
      <span translate="no" safe>
        “{query}”
      </span>
      …
    </span>
  )
}

export function CastFailed() {
  return <span>The name lookup did not answer — try again in a moment.</span>
}

export function CastNone({ query, work }: { query: string; work: string }) {
  return (
    <span>
      No{' '}
      <span translate="no" safe>
        “{query}”
      </span>{' '}
      among the characters of{' '}
      <span translate="no" safe>
        {work}
      </span>
    </span>
  )
}
