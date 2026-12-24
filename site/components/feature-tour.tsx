import { Button } from '@/components/ui/button'
import { stickerSet } from '@/lib/lead-cast'
import { json } from '@/lib/render'
import type { Line } from '@/lib/terminal'
import type { Theme } from '@/lib/themes'
import { filmOf, linesOf, type Look, type Rect, type Shot, TOUR_TAB, TOUR_TITLE, type TourData } from '@/lib/tour'
import { type Chapter, CHAPTERS } from '@/lib/tour-chapters'
import { wearStyle } from '@/lib/wear'
import { CommandRow } from './command-row'
import { LeadEdges } from './lead-stage'
import { PlayIcon } from './play-icon'
import { WindowTabs } from './tab-window'
import { TerminalLines, TerminalScreen } from './terminal'
import { TerminalFrame, WINDOW_TITLE } from './terminal-frame'

export interface TourArt {
  src: string
  srcset: string
}

export const TOUR_PAUSE = 'Pause the tour'

export const TOUR_PLAY = 'Play the tour'

const ART_SIZES = '(min-width: 900px) 640px, 100vw'

const THUMB_SIZES = '180px'

const FIRST: Look = { home: TOUR_TAB, near: false, mode: 'dark' }

export function TourPicture({ art, thumb = false }: { art: TourArt; thumb?: boolean }) {
  return (
    <img
      src={art.src}
      srcset={art.srcset}
      sizes={thumb ? THUMB_SIZES : ART_SIZES}
      alt=""
      decoding={thumb ? 'sync' : 'async'}
    />
  )
}

export function TourThumb({ thumb: [row, col, rows, cols], art }: { thumb: Rect; art: TourArt }) {
  return (
    <span data-tour-thumb style={`--row:${row};--col:${col};--rows:${rows};--cols:${cols}`}>
      <TourPicture art={art} thumb />
    </span>
  )
}

export function TourLine({ line }: { line: Line }) {
  return <TerminalLines lines={[line]} />
}

function TourWindow({ cast, home, data }: { cast: Theme[]; home: Theme; data: TourData }) {
  const first = filmOf(0, data, FIRST).shots[0] as Shot

  return (
    <div data-tour-window>
      <TerminalFrame
        data-tour-frame
        raised
        style={wearStyle(home)}
        heading={
          <span data-tour-name aria-hidden="true" translate="no" class={WINDOW_TITLE} safe>
            {first.title}
          </span>
        }
        tabs={<WindowTabs themes={cast} active={TOUR_TAB} />}
      >
        <div data-tour-screen aria-hidden="true">
          <span data-tour-art />
          <div data-tour-body>
            <div data-tour-view>
              <div data-tour-camera>
                <TerminalScreen>
                  {linesOf(data, first, FIRST).map((line) => (
                    <span data-tour-row>
                      <TourLine line={line} />
                    </span>
                  ))}
                </TerminalScreen>
                <span data-tour-pic />
              </div>
            </div>
            <div data-tour-marks>
              <i data-tour-shade>
                <b />
              </i>
              <i data-tour-ring />
            </div>
          </div>
        </div>
      </TerminalFrame>
    </div>
  )
}

function Dock({ home }: { home: Theme }) {
  return (
    <div data-tour-dock style={wearStyle(home)}>
      <Button variant="scene" size="md" data-tour-play aria-label={TOUR_PAUSE}>
        <PlayIcon />
        <span data-tour-word>
          <span>Play</span>
        </span>
      </Button>
      <div data-tour-ticks aria-hidden="true">
        {CHAPTERS.map((_, at) => (
          <span data-tour-tick data-now={at === 0 ? '' : undefined}>
            <i data-tour-bar>
              <b />
            </i>
          </span>
        ))}
      </div>
    </div>
  )
}

function Part({ chapter: { title, text, command }, at }: { chapter: Chapter; at: number }) {
  const id = `tour-${at + 1}`

  return (
    <li data-tour-part data-now={at === 0 ? '' : undefined} style={`--at:${at}`}>
      <h3>
        <button type="button" data-tour-go aria-expanded={String(at === 0)} aria-controls={id}>
          <span class="font-display font-black" safe>
            {title}
          </span>
        </button>
      </h3>
      <div id={id} data-tour-say>
        <div>
          <p data-tour-title aria-hidden="true" class="font-display text-display-md font-black text-balance" safe>
            {title}
          </p>
          <p class="text-base text-pretty text-soft-foreground" safe>
            {text}
          </p>
          {command ? <CommandRow command={command} class="max-w-full justify-self-start" /> : null}
        </div>
      </div>
    </li>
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
  const home = cast.find(({ name }) => name === TOUR_TAB) as Theme

  const arts: Record<string, TourArt> = Object.fromEntries(
    cast.map(({ name }) => [name, { src: stickers[name] ?? '', srcset: stickerSet(stickers, name) }]),
  )

  return (
    <feature-tour data-playing>
      <div data-tour-ground aria-hidden="true">
        <LeadEdges />
        <i data-tour-field />
      </div>
      <h2 id="features" class="font-display text-display-lg font-black text-balance">
        {TOUR_TITLE}
      </h2>
      <div data-tour-player>
        <TourWindow cast={cast} home={home} data={data} />
        <Dock home={home} />
      </div>
      <ol data-tour-list>
        {CHAPTERS.map((chapter, at) => (
          <Part chapter={chapter} at={at} />
        ))}
      </ol>
      <script type="application/json" data-tour-arts>
        {json(arts)}
      </script>
    </feature-tour>
  )
}
