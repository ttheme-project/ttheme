import { Kbd } from '@/components/ui/kbd'
import { stickerSet } from '@/lib/lead-cast'
import { json } from '@/lib/render'
import type { Line } from '@/lib/terminal'
import type { Theme } from '@/lib/themes'
import {
  type Cap,
  type Chapter,
  CHAPTERS,
  INTRO,
  type Rect,
  sceneAt,
  shownLine,
  TOUR_ROWS,
  TOUR_TABS,
  type TourData,
} from '@/lib/tour'
import { CommandRow } from './command-row'
import { LeadEdges } from './lead-stage'
import { WindowTabs } from './tab-window'
import { TerminalLines, TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

export interface TourArt {
  src: string
  srcset: string
}

const ART_SIZES = '(min-width: 900px) 640px, 100vw'

const THUMB_SIZES = '180px'

export function TourPicture({ art, thumb = false }: { art: TourArt; thumb?: boolean }) {
  return (
    <>
      <i data-tour-tint style={`mask-image:url(${art.src})`} />
      <img src={art.src} srcset={art.srcset} sizes={thumb ? THUMB_SIZES : ART_SIZES} alt="" decoding="async" />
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

export function TourCap({ cap }: { cap: Cap }) {
  return cap === 'new tab' ? (
    <>
      <span data-key="apple">⌘T</span>
      <span data-key="other">ctrl shift T</span>
    </>
  ) : (
    <span>{cap}</span>
  )
}

function TourWindow({ data }: { data: TourData }) {
  const scene = sceneAt(0, 1 / 2, data)
  const frame = scene && data.frames[scene.frame]

  return (
    <div data-tour-window>
      <TerminalFrame
        data-tour-frame
        raised
        roomy
        tabs={
          <div data-tour-tabs class="contents">
            <WindowTabs tabs={[{ title: scene?.tabs[0]?.title ?? '' }]} active={0} room={TOUR_TABS} />
          </div>
        }
      >
        <span data-tour-art />
        <div data-tour-body>
          <div data-tour-camera>
            <TerminalScreen>
              {Array.from({ length: TOUR_ROWS }, (_, row) => (
                <span data-tour-row>{scene && frame ? <TourLine line={shownLine(frame, scene, row)} /> : ''}</span>
              ))}
            </TerminalScreen>
            <span data-tour-pic />
            <i data-tour-spot />
          </div>
        </div>
      </TerminalFrame>
      <span data-tour-cap>
        <Kbd variant="cap" />
      </span>
    </div>
  )
}

function Part({ chapter: { title, text, command } }: { chapter: Chapter }) {
  return (
    <div data-tour-part>
      <h3 class="font-display text-display-lg font-black text-balance" safe>
        {title}
      </h3>
      <p class="text-base text-pretty text-soft-foreground" safe>
        {text}
      </p>
      <CommandRow command={command} class="max-w-full" />
    </div>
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
    <feature-tour>
      <div data-tour-stage aria-hidden="true">
        <LeadEdges />
        <i data-tour-field />
        <TourWindow data={data} />
      </div>
      <section aria-labelledby="features" data-tour-text>
        <div data-tour-part data-now>
          <div data-tour-intro>
            <h2 id="features" class="font-display text-display-hero font-black text-balance" safe>
              {INTRO.title}
            </h2>
            <p class="text-base text-soft-foreground" safe>
              {INTRO.text}
            </p>
          </div>
        </div>
        {CHAPTERS.map((chapter) => (
          <Part chapter={chapter} />
        ))}
      </section>
      <script type="application/json" data-tour-arts>
        {json(arts)}
      </script>
    </feature-tour>
  )
}
