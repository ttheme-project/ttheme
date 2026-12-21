import type { PropsWithChildren } from '@kitajs/html'
import type { Facts } from '@/lib/facts'
import { CAST } from '@/lib/lead-cast'
import { json } from '@/lib/render'
import type { Credited } from '@/lib/thanks'
import { fullNameOf, isBuiltin, type Theme } from '@/lib/themes'
import { TOUR_DATA } from '@/lib/tour-frames'
import { ArtCallDialog } from './art-call'
import { CommandRow, InitRow } from './command-row'
import { FeatureTour } from './feature-tour'
import { HomeFetch } from './home-fetch'
import { Thanks } from './home-thanks'
import { LeadCredits, LeadEdges, LeadHero, LeadSeam, LeadWorld } from './lead-stage'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'
import { TerminalList } from './terminal-list'

const STEPS = [
  {
    title: 'Install',
    text: 'You need Node 22+ and zsh. It shows you every file first and asks before it changes anything.',
  },
  {
    title: 'Browse',
    text: 'Find more characters in Browse and add them.',
    command: 'ttheme',
  },
]

function Step({ number, title, text, children }: PropsWithChildren<{ number: number; title: string; text: string }>) {
  return (
    <li class="flex min-w-0 flex-col gap-2.5 p-6 not-first:border-l max-[1080px]:not-first:border-t max-[1080px]:not-first:border-l-0 max-[640px]:grid max-[640px]:grid-cols-[4.5rem_minmax(0,1fr)] max-[640px]:gap-x-3 max-[640px]:p-4.5">
      <span class="flex items-baseline gap-2.5 max-[640px]:row-span-2 max-[640px]:flex-col max-[640px]:items-start max-[640px]:gap-1">
        <span class="font-mono text-sm text-muted-foreground">{number}</span>
        <span class="font-display text-display-sm font-black" safe>
          {title}
        </span>
      </span>
      <p class="text-sm text-pretty text-soft-foreground" safe>
        {text}
      </p>
      <div class="mt-auto pt-1">{children}</div>
    </li>
  )
}

export function LeadUse({ theme }: { theme: Theme }) {
  const use = `ttheme use ${theme.name}`

  return <CommandRow command={isBuiltin(theme) ? use : `ttheme add ${fullNameOf(theme)} && ${use}`} />
}

export function Home({
  facts,
  terminals,
  cast,
  stickers,
  contributors,
}: {
  cast: Theme[]
  facts: Facts
  terminals: Record<string, string>
  stickers: Record<string, string>
  contributors: readonly Credited[]
}) {
  const theme = cast[0] as Theme

  return (
    <lead-showcase class="flex min-h-dvh flex-col">
      <SiteHeader current="/" facts={facts} />
      <main id="content" class="grid grid-cols-[minmax(0,1fr)]">
        <div data-lead-stage style={`--ink-left:${CAST[0]?.ink[0] ?? 1410}`}>
          <LeadWorld stickers={stickers} />
          <LeadSeam />
          <div data-lead-front>
            <LeadEdges />
            <LeadCredits />
            <LeadHero cast={cast} />
          </div>
          <div data-lead-sheet>
            <section
              aria-labelledby="features"
              class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)] gap-12 py-12 lead-stacked:gap-4 lead-stacked:pt-18"
            >
              <h2 id="features" class="font-display text-display-lg font-black">
                Everything you can do with ttheme
              </h2>
              <FeatureTour cast={cast} stickers={stickers} data={TOUR_DATA} />
            </section>
          </div>
          <div data-lead-terminals>
            <LeadEdges sides={['right']} />
            <div class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)]">
              <TerminalList icons={terminals} />
            </div>
          </div>
        </div>

        <div class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)]">
          <section aria-labelledby="install" class="grid gap-6 py-12">
            <h2 id="install" class="font-display text-display-lg font-black">
              Get started in three steps
            </h2>
            <ol class="grid grid-cols-3 rounded-3xl border bg-card shadow-sm max-[1080px]:grid-cols-1">
              {STEPS.map((step, index) => (
                <Step number={index + 1} title={step.title} text={step.text}>
                  {step.command ? <CommandRow command={step.command} /> : <InitRow />}
                </Step>
              ))}
              <Step number={3} title="Use" text="Change this tab's palette. Your other tabs keep theirs.">
                <div data-lead-use class="contents">
                  <LeadUse theme={theme} />
                </div>
              </Step>
            </ol>
          </section>
        </div>

        <Thanks contributors={contributors} />

        <div class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)]">
          <HomeFetch facts={facts} />
        </div>
      </main>
      <SiteFooter facts={facts} />
      <ArtCallDialog lead={theme} stickers={stickers} />
      <kaomoji-rain>
        <div aria-hidden="true" class="pointer-events-none fixed inset-0 z-50 overflow-hidden" />
      </kaomoji-rain>
      <script type="application/json" data-cast>
        {json(cast)}
      </script>
    </lead-showcase>
  )
}
