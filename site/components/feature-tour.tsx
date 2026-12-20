import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup } from '@/components/ui/toggle-group'
import { NewTab } from '@/lib/icons'
import { STICKER_CREDITS } from '@/lib/lead-cast'
import type { Theme } from '@/lib/themes'
import {
  EDGES,
  FIRST_STATE,
  FIRST_STRENGTH,
  PLACES,
  PRESETS,
  shownTheme,
  type Stop,
  tabsOf,
  TOUR,
  tourLines,
  type TourState,
} from '@/lib/tour'
import { wearStyle } from '@/lib/wear'
import { ByMode } from './by-mode'
import { CommandRow } from './command-row'
import { WindowTabs } from './tab-window'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

function Prose({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, at) =>
        at % 2 === 1 ? (
          <code translate="no" class="font-mono text-code text-foreground" safe>
            {part}
          </code>
        ) : (
          <span safe>{part}</span>
        ),
      )}
    </>
  )
}

export function TourScreen({ cast, tab, state }: { cast: readonly Theme[]; tab: Theme; state: TourState }) {
  return (
    <ByMode
      theme={shownTheme(cast, tab, state)}
      render={(shown) => (
        <TerminalScreen
          lines={tourLines(state.stop, shown, cast, state)}
          decorative
          class="relative overflow-hidden px-5.5 pt-4 pb-5 text-code"
        />
      )}
    />
  )
}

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
                <p class="max-w-[44ch] text-base text-pretty text-soft-foreground">
                  <Prose text={stop.text} />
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

function Art({ tabs, stickers }: { tabs: Theme[]; stickers: Record<string, string> }) {
  return (
    <div
      data-tour-art
      data-edge={FIRST_STATE.edge}
      aria-hidden="true"
      hidden
      class="pointer-events-none absolute top-6 right-6 bottom-0 w-5/12"
      style={`--strength:${FIRST_STRENGTH / 100}`}
    >
      {tabs.map((theme, at) => {
        const src = stickers[theme.name] ?? ''

        return (
          <div data-tour-who={theme.name} data-off={at === 0 ? undefined : ''} class="absolute inset-0">
            <span data-tour-backdrop class="absolute inset-x-4 top-10 bottom-0 rounded-xl" />
            <span data-tour-tint class="absolute inset-0 isolate">
              <span class="absolute inset-0 bg-(--cu)" style={`mask-image:url(${src})`} data-tour-mask />
              <img
                src={src}
                alt=""
                loading="lazy"
                decoding="async"
                class="absolute inset-0 size-full object-contain object-right-bottom mix-blend-luminosity"
              />
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Credits({ tabs }: { tabs: Theme[] }) {
  const credited = tabs.flatMap((theme, at) => {
    const credit = STICKER_CREDITS.find((one) => one.name === theme.name)

    return credit ? [{ credit, shown: at === 0 }] : []
  })

  return (
    <>
      {credited.map(({ credit, shown }) => (
        <p data-tour-credit={credit.name} hidden={!shown} class="text-xs text-muted-foreground">
          <span safe>{`${credit.verb} `}</span>
          <a
            href={credit.post ?? credit.profile}
            target="_blank"
            rel="noopener"
            class="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
          >
            <span translate="no" safe>
              {credit.artist ?? credit.handle}
            </span>
            <NewTab />
          </a>
        </p>
      ))}
    </>
  )
}

function Choices({
  stop,
  label,
  values,
  first,
}: {
  stop: Stop
  label: string
  values: readonly string[]
  first: string
}) {
  return (
    <ToggleGroup label={label} data-tour-choice={stop} class="flex flex-wrap gap-1.5">
      {values.map((value) => (
        <Toggle variant="chip" value={value} pressed={value === first}>
          <span translate="no" safe>
            {value}
          </span>
        </Toggle>
      ))}
    </ToggleGroup>
  )
}

function Controls({ tabs }: { tabs: Theme[] }) {
  return (
    <div class="flex min-h-8 flex-wrap items-center gap-x-5 gap-y-3">
      <div data-tour-controls="picture" hidden class="contents">
        <Choices stop="picture" label="Edge" values={EDGES} first={FIRST_STATE.edge} />
        <label class="inline-flex items-center gap-2.5 text-sm font-medium text-soft-foreground">
          Strength
          <input
            type="range"
            min="15"
            max="100"
            value={String(FIRST_STRENGTH)}
            autocomplete="off"
            data-tour-strength
            class="w-32 accent-primary"
          />
        </label>
        <Credits tabs={tabs} />
      </div>
      <div data-tour-controls="pin" hidden class="contents">
        <Choices stop="pin" label="Where you are" values={PLACES} first={FIRST_STATE.place} />
      </div>
      <div data-tour-controls="preset" hidden class="contents">
        <Choices stop="preset" label="Preset" values={PRESETS} first={FIRST_STATE.preset} />
      </div>
    </div>
  )
}

export function FeatureTour({ cast, stickers }: { cast: Theme[]; stickers: Record<string, string> }) {
  const tabs = tabsOf(cast)
  const tab = tabs[0] as Theme

  return (
    <feature-tour class="flex flex-wrap items-start gap-10">
      <Stops />
      <div class="flex min-w-0 flex-[999_1_35rem] flex-col gap-4 max-[960px]:order-first">
        <TerminalFrame
          data-tour-window
          style={wearStyle(tab)}
          recolor
          raised
          roomy
          tabs={
            <div class="flex min-w-0 flex-1 items-center gap-3">
              <WindowTabs tabs={tabs.map((theme, id) => ({ id, theme }))} active={0} />
              <span
                data-tour-label
                aria-hidden="true"
                translate="no"
                class="ml-auto truncate font-mono text-xs text-(--fg)/70 max-[640px]:hidden"
                safe
              >
                {TOUR[0]?.window ?? ''}
              </span>
            </div>
          }
        >
          <div class="relative min-h-104 overflow-hidden">
            <Art tabs={tabs} stickers={stickers} />
            <div data-tour-screen class="contents">
              <TourScreen cast={cast} tab={tab} state={FIRST_STATE} />
            </div>
          </div>
        </TerminalFrame>
        <Controls tabs={tabs} />
      </div>
    </feature-tour>
  )
}
