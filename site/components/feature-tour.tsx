import { Pause, Play } from 'lucide'
import { Button } from '@/components/ui/button'
import { Icon } from '@/lib/icons'
import { stickerSet } from '@/lib/lead-cast'
import { json } from '@/lib/render'
import type { Line } from '@/lib/terminal'
import type { Theme } from '@/lib/themes'
import { filmOf, linesOf, type Look, type Rect, type Shot, TOUR_TAB, TOUR_TITLE, type TourData } from '@/lib/tour'
import { type Chapter, CHAPTERS } from '@/lib/tour-chapters'
import { wearStyle } from '@/lib/wear'
import { CommandRow } from './command-row'
import { LeadEdges } from './lead-stage'
import { WindowTabs } from './tab-window'
import { TerminalLines, TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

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
    <>
      <i data-tour-tint style={`mask-image:url(${art.src})`} />
      <img
        src={art.src}
        srcset={art.srcset}
        sizes={thumb ? THUMB_SIZES : ART_SIZES}
        alt=""
        decoding={thumb ? 'sync' : 'async'}
      />
    </>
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

export function TourNote({ words }: { words: string }) {
  return (
    <>
      {words.split('\n').map((line) => (
        <span class="block" safe>
          {line}
        </span>
      ))}
    </>
  )
}

function TourWindow({ cast, data }: { cast: Theme[]; data: TourData }) {
  const home = cast.find(({ name }) => name === TOUR_TAB) as Theme
  const lines = linesOf(data, filmOf(0, data, FIRST).shots[0] as Shot, FIRST)

  return (
    <div data-tour-window>
      <TerminalFrame
        data-tour-frame
        raised
        roomy
        style={wearStyle(home)}
        tabs={<WindowTabs themes={cast} active={TOUR_TAB} />}
      >
        <span data-tour-art aria-hidden="true" />
        <div data-tour-body aria-hidden="true">
          <div data-tour-view>
            <div data-tour-camera>
              <TerminalScreen>
                {lines.map((line) => (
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
            <p data-tour-note class="rounded-xl border px-3 py-2 text-sm shadow-lg" />
          </div>
        </div>
      </TerminalFrame>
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
      <i data-tour-bar aria-hidden="true">
        <b />
      </i>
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
        <TourWindow cast={cast} data={data} />
        <Button variant="outline" size="icon-md" data-tour-play aria-label={TOUR_PAUSE}>
          <span data-tour-icon="pause">
            <Icon node={Pause} />
          </span>
          <span data-tour-icon="play">
            <Icon node={Play} />
          </span>
        </Button>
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
