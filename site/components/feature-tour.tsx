import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { NewTab } from '@/lib/icons'
import { STICKER_CREDITS, stickerSet } from '@/lib/lead-cast'
import { json } from '@/lib/render'
import type { Line } from '@/lib/terminal'
import type { Theme } from '@/lib/themes'
import {
  framed,
  type Guide,
  guideOf,
  type Hit,
  hitsOf,
  linesOf,
  TOUR,
  TOUR_TABS,
  type TourData,
  type TourState,
  wornOf,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { CommandRow } from './command-row'
import { WindowTabs } from './tab-window'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

export interface TourArt {
  src: string
  srcset: string
}

const ART_SIZES = '(min-width: 960px) 880px, 100vw'

function Stops() {
  return (
    <ol class="m-0 min-w-0 flex-[1_1_22rem] list-none border-b p-0">
      {TOUR.map((stop, at) => (
        <li class="border-t">
          <Collapsible open={at === 0} data-tour-stop={stop.id}>
            <CollapsibleTrigger class="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 rounded-lg py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span
                data-tour-bar
                aria-hidden="true"
                class="absolute inset-y-3.5 -left-4 w-0.5 rounded-full bg-primary"
              />
              <span class="font-mono text-xs/7 text-muted-foreground tabular-nums" safe>
                {String(at + 1).padStart(2, '0')}
              </span>
              <h3 data-tour-title class="font-display text-display-sm font-black" safe>
                {stop.title}
              </h3>
            </CollapsibleTrigger>
            <CollapsiblePanel>
              <div class="grid gap-3 pb-4.5 pl-12">
                <p class="max-w-[44ch] text-base text-pretty text-soft-foreground" safe>
                  {stop.text}
                </p>
                <CommandRow command={stop.command} class="max-w-full justify-self-start" />
              </div>
            </CollapsiblePanel>
          </Collapsible>
        </li>
      ))}
    </ol>
  )
}

function HitButton({ hit }: { hit: Hit }) {
  return (
    <button
      type="button"
      data-tour-hit
      data-key={hit.key}
      data-to={hit.to}
      style={`--row:${hit.row};--col:${hit.col};--span:${hit.width}`}
    >
      <span class="sr-only" safe>
        {hit.label}
      </span>
    </button>
  )
}

export function TourScreen({ lines, guide, hits, art }: { lines: Line[]; guide: Guide; hits: Hit[]; art: TourArt }) {
  const { spot } = guide

  return (
    <>
      <span data-tour-art aria-hidden="true">
        <span data-tour-tint style={`mask-image:url(${art.src})`} />
        <img src={art.src} srcset={art.srcset} sizes={ART_SIZES} alt="" decoding="async" />
      </span>
      <div data-tour-grid>
        <TerminalScreen lines={lines} decorative />
        <span
          data-tour-spot
          aria-hidden="true"
          style={`--top:${spot.top};--left:${spot.left};--width:${spot.width};--height:${spot.height}`}
        />
        <div data-tour-coach style={`--top:${guide.top};--left:${guide.left}`}>
          <p data-tour-bubble>
            <kbd translate="no" safe>
              {guide.key}
            </kbd>
            <span safe>{guide.text}</span>
          </p>
        </div>
        {hits.map((hit) => (
          <HitButton hit={hit} />
        ))}
      </div>
    </>
  )
}

function Credits({ cast, worn }: { cast: Theme[]; worn: string }) {
  const credited = cast.flatMap((theme) => STICKER_CREDITS.filter((credit) => credit.name === theme.name))

  return (
    <>
      {credited.map((credit) => (
        <p
          data-tour-credit={credit.name}
          hidden={credit.name !== worn}
          class="text-xs whitespace-nowrap text-muted-foreground"
        >
          <span safe>{`${credit.verb} `}</span>
          <a
            href={credit.post ?? credit.profile}
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-0.5 font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          >
            <span translate="no" safe>
              {credit.artist ?? credit.handle}
            </span>
            <NewTab class="size-3 flex-none" />
          </a>
        </p>
      ))}
    </>
  )
}

export function FeatureTour({
  cast,
  stickers,
  data,
}: {
  cast: Theme[]
  stickers: Record<string, string>
  data: TourData
}) {
  const names = cast.map((theme) => theme.name)
  const tabs = cast.slice(0, TOUR_TABS)
  const first = names[0] ?? ''
  const state: TourState = { stop: 'tab', tab: 0, frame: framed('tab', 0, names), worn: first, applied: null }
  const worn = wornOf(state, data, names)
  const theme = cast.find((one) => one.name === worn) ?? (cast[0] as Theme)

  const arts: Record<string, TourArt> = Object.fromEntries(
    names.map((name) => [name, { src: stickers[name] ?? '', srcset: stickerSet(stickers, name) }]),
  )

  return (
    <feature-tour class="flex flex-wrap items-start gap-10">
      <Stops />
      <div class="sticky top-24 flex min-w-0 flex-[999_1_35rem] flex-col gap-3 max-[960px]:static max-[960px]:order-first">
        <TerminalFrame
          data-tour-window
          style={wearStyle(theme)}
          recolor
          raised
          roomy
          tabs={<WindowTabs tabs={tabs.map((one, id) => ({ id, theme: one }))} active={0} />}
        >
          <div data-tour-body role="toolbar" aria-roledescription="terminal" tabindex="0" aria-describedby="tour-keys">
            <TourScreen
              lines={linesOf(data.frames[state.frame])}
              guide={guideOf(state)}
              hits={hitsOf(state, data)}
              art={arts[worn] as TourArt}
            />
          </div>
        </TerminalFrame>
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p id="tour-keys" class="text-xs text-muted-foreground">
            This is ttheme itself. Click it and press the keys it shows.
          </p>
          <Credits cast={cast} worn={worn} />
        </div>
      </div>
      <script type="application/json" data-tour-arts>
        {json(arts)}
      </script>
    </feature-tour>
  )
}
