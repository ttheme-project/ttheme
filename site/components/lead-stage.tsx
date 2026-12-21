import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { marketplacePath } from '@/lib/gallery'
import { BrandIcon, Icon } from '@/lib/icons'
import { CAST, STICKER_CREDITS, stickerSet, stickerSizes } from '@/lib/lead-cast'
import { OWN_NAME } from '@/lib/sessions'
import { type Line, linesOf } from '@/lib/terminal'
import { BUILTIN, type Theme } from '@/lib/themes'
import { headlineEm } from '@/lib/wear'
import { ArtCallStage } from './art-call'
import { InitRow } from './command-row'
import { TerminalScreen } from './terminal'
import { TerminalFrame, WINDOW_TITLE } from './terminal-frame'

const LEAD = 'use'

export const PAUSE = 'Pause the characters'

export const PLAY = 'Play the characters'

const PROMPT = '«6»~/dotfiles «8»main «13»❯ «»'

const USE: Line = [...(linesOf([`${PROMPT}ttheme use `])[0] ?? []), OWN_NAME]

const WINDOW_LINES: Line[] = [
  USE,
  ...linesOf([
    '«8»this tab only',
    `${PROMPT}ls -F`,
    '«12»shell/«»  «12»themes/«»  «10»setup.sh*«»  «6»zshrc@«»  «1»dist.tgz«»  todo.md',
    `${PROMPT}«c» `,
  ]),
]

const SHORT_PROMPT = '«13»❯ «»'

const SHORT_LINES: Line[] = [
  [...(linesOf([`${SHORT_PROMPT}ttheme use `])[0] ?? []), OWN_NAME],
  ...linesOf(['«8»this tab only', `${SHORT_PROMPT}«c» `]),
]

export function LeadWorld({ stickers }: { stickers: Record<string, string> }) {
  return (
    <div data-lead-world aria-hidden="true">
      <div data-lead-field>
        <i data-lead-was />
        <i data-lead-solid />
      </div>
      <div data-lead-cast>
        {CAST.map((member, at) => (
          <img
            data-lead-sticker={member.name}
            data-bleed={member.ink[1] >= 1410 ? '' : undefined}
            data-on={String(at === 0)}
            src={at === 0 ? stickers[member.name] : undefined}
            srcset={at === 0 ? stickerSet(stickers, member.name) : undefined}
            data-src={at === 0 ? undefined : stickers[member.name]}
            data-srcset={at === 0 ? undefined : stickerSet(stickers, member.name)}
            sizes={stickerSizes(member.name)}
            alt=""
            width="1410"
            height="756"
            decoding="async"
            fetchpriority={at === 0 ? 'high' : undefined}
            style={`--face:${member.face.toFixed(4)};--scale:${member.scale.toFixed(4)};--ink-left:${member.ink[0]}`}
          />
        ))}
      </div>
    </div>
  )
}

function EdgeField() {
  return (
    <>
      <div data-lead-edge-was>
        <i />
      </div>
      <div data-lead-edge-solid>
        <i />
      </div>
    </>
  )
}

export function LeadSeam() {
  return (
    <div aria-hidden="true" data-lead-edge="top">
      <EdgeField />
    </div>
  )
}

export function LeadEdges({ sides = ['left', 'right'] }: { sides?: readonly ('left' | 'right')[] }) {
  return (
    <div aria-hidden="true" data-lead-edges>
      {sides.map((side) => (
        <div data-lead-edge={side}>
          <EdgeField />
        </div>
      ))}
    </div>
  )
}

export function LeadCredits() {
  return (
    <div data-lead-credits>
      {STICKER_CREDITS.map((credit, at) => (
        <p data-lead-credit={credit.name} data-on={String(at === 0)}>
          {credit.namedOnLanding ? (
            <>
              <span class="sr-only" safe>{`${credit.verb} `}</span>
              {credit.artist === null ? null : (
                <>
                  <span lang={credit.japanese ? 'ja' : undefined} translate="no" safe>
                    {credit.artist}
                  </span>{' '}
                </>
              )}
              <a href={credit.profile} target="_blank" rel="noopener">
                <b translate="no" safe>
                  {credit.handle}
                </b>
                <span class="sr-only">, opens in a new tab</span>
              </a>
            </>
          ) : null}
          <a data-lead-post href={credit.post ?? credit.profile} target="_blank" rel="noopener">
            <BrandIcon icon={credit.siteIcon} />
            <span class="sr-only">{credit.post === null ? 'Profile' : 'Original post'}</span>
            <span class="sr-only">, opens in a new tab</span>
          </a>
          {credit.license === null ? null : (
            <a data-lead-license href={credit.license.url} target="_blank" rel="noopener">
              <BrandIcon icon={credit.license.icon} />
              <span class="sr-only" safe>{`${credit.license.brand} `}</span>
              <span safe>{credit.license.terms}</span>
              <span class="sr-only">, opens in a new tab</span>
            </a>
          )}
          {credit.after === null ? null : (
            <span data-lead-after>
              <span>After </span>
              <b translate="no" safe>
                {credit.after.work}
              </b>
            </span>
          )}
        </p>
      ))}
    </div>
  )
}

function LeadStepper({ cast }: { cast: Theme[] }) {
  return (
    <div
      data-lead-stepper
      data-playing
      class="flex flex-col rounded-2xl bg-(--bg) text-(--fg) shadow-md inset-ring inset-ring-(--fg)/18"
    >
      <div data-lead-capsule class="flex h-16 items-center px-1">
        <Button variant="scene" size="icon-lg" data-lead-step="-1" aria-label="Previous character">
          <Icon node={ChevronLeft} class="size-5" />
        </Button>
        <div class="flex min-w-0 flex-1 flex-col items-center gap-0.5">
          <span
            aria-hidden="true"
            translate="no"
            class="flex max-w-full items-baseline gap-1.5 overflow-hidden whitespace-nowrap"
          >
            <b data-text="name" class="min-w-0 truncate font-mono text-sm leading-4.5 font-semibold" />
            <i class="size-0.75 flex-none self-center rounded-full bg-(--fg)/40" />
            <span data-text="work" class="min-w-0 shrink-1000 truncate text-xs leading-4.5 text-(--fg)/70" />
          </span>
          <RadioGroup variant="dot" label="try a character">
            {cast.map((theme, at) => (
              <RadioGroupItem variant="dot" name="lead-pick" value={theme.name} checked={at === 0}>
                <span class="sr-only" translate="no" safe>
                  {theme.name}
                </span>
              </RadioGroupItem>
            ))}
          </RadioGroup>
        </div>
        <Button variant="scene" size="icon-lg" data-lead-step="1" aria-label="Next character">
          <Icon node={ChevronRight} class="size-5" />
        </Button>
      </div>
      <i aria-hidden="true" class="mx-4 block h-px bg-(--fg)/14" />
      <div class="flex h-13 items-center pr-1.5 pl-2.5">
        <button
          type="button"
          data-lead-play
          aria-label={PAUSE}
          class="relative grid size-11 flex-none place-items-center rounded-full text-(--fg)/70 outline-none transition-colors duration-150 hover:bg-(--fg)/12 hover:text-(--fg) focus-visible:ring-2 focus-visible:ring-(--cu)"
        >
          <svg aria-hidden="true" viewBox="0 0 36 36" class="absolute inset-1 size-9 -rotate-90">
            <circle cx="18" cy="18" r="16" fill="none" stroke-width="2.5" class="stroke-(--fg)/16" />
            <circle
              data-lead-ring
              cx="18"
              cy="18"
              r="16"
              fill="none"
              stroke-width="2.5"
              stroke-linecap="round"
              pathLength="100"
              stroke-dasharray="100"
              stroke-dashoffset="100"
              class="stroke-(--fg)"
            />
          </svg>
          <span data-lead-icon="pause">
            <Icon node={Pause} class="size-3.5" />
          </span>
          <span data-lead-icon="play">
            <Icon node={Play} class="size-3.5" />
          </span>
        </button>
        <i aria-hidden="true" class="mr-1.5 ml-2.5 block h-5 w-px flex-none bg-(--fg)/16" />
        <ArtCallStage />
      </div>
    </div>
  )
}

export function LeadHero({ cast }: { cast: Theme[] }) {
  const theme = cast[0] as Theme

  return (
    <section aria-label="ttheme" data-lead-hero>
      <div data-lead-copy class="@container">
        <h1 class="font-display text-display-hero font-black" style={`--lead-prefix:${headlineEm(`${LEAD} `)}`}>
          {LEAD}{' '}
          <sparkle-burst class="relative inline-block">
            <span data-lead-name translate="no">
              <span class="sr-only" safe>
                {theme.name}
              </span>
            </span>
          </sparkle-burst>
          <br />
          in your terminal
        </h1>
      </div>
      <p data-lead-about class="text-base text-pretty text-soft-foreground">
        Who's your favorite? The one from the game you keep replaying, or the anime you rewatch every year? Now you can
        be together in your terminal!
      </p>
      <div data-lead-actions>
        <LinkButton variant="lead" size="xl" href={marketplacePath(BUILTIN)}>
          Browse Palettes
          <Icon node={ArrowRight} />
        </LinkButton>
        <InitRow class="bg-muted" />
      </div>
      <TerminalFrame
        data-lead-window
        raised
        roomy
        heading={
          <span data-lead-title aria-hidden="true" translate="no" class={WINDOW_TITLE}>
            ttheme / <span data-text="name" /> / <span data-text="work" />
          </span>
        }
      >
        <TerminalScreen
          lines={WINDOW_LINES}
          decorative
          class="overflow-hidden px-4.5 pt-3 pb-4 text-code [--term-leading:1.6] max-[640px]:hidden"
        />
        <TerminalScreen
          lines={SHORT_LINES}
          decorative
          class="hidden overflow-hidden px-3.5 pt-2 pb-3.5 text-xs [--term-leading:1.6] max-[640px]:block"
        />
      </TerminalFrame>
      <LeadStepper cast={cast} />
    </section>
  )
}
