import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide'
import { Button, LinkButton } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { marketplacePath } from '@/lib/gallery'
import { BrandIcon, Icon } from '@/lib/icons'
import { CAST, STICKER_CREDITS, STICKER_SIZES, stickerSet } from '@/lib/lead-cast'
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
            data-on={String(at === 0)}
            src={at === 0 ? stickers[member.name] : undefined}
            srcset={at === 0 ? stickerSet(stickers, member.name) : undefined}
            data-src={at === 0 ? undefined : stickers[member.name]}
            data-srcset={at === 0 ? undefined : stickerSet(stickers, member.name)}
            sizes={STICKER_SIZES}
            alt=""
            width="1410"
            height="756"
            decoding="async"
            fetchpriority={at === 0 ? 'high' : undefined}
            style={`--face:${member.face.toFixed(4)};--scale:${member.scale.toFixed(4)}`}
          />
        ))}
      </div>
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
            <span class="flex-none text-xs leading-4.5 text-(--fg)/40">·</span>
            <span data-text="work" class="min-w-0 shrink-1000 truncate text-xs leading-4.5 text-(--fg)/70" />
          </span>
          <div class="flex items-center gap-1">
            <Button variant="scene" size="icon-sm" data-lead-play aria-label={PAUSE}>
              <span data-lead-icon="pause">
                <Icon node={Pause} class="size-3.5" />
              </span>
              <span data-lead-icon="play">
                <Icon node={Play} class="size-3.5" />
              </span>
            </Button>
            <RadioGroup variant="dot" label="try a character">
              {cast.map((theme, at) => (
                <RadioGroupItem variant="dot" name="lead-pick" value={theme.name} checked={at === 0}>
                  <i data-lead-tick aria-hidden="true">
                    <i />
                  </i>
                  <span class="sr-only" translate="no" safe>
                    {theme.name}
                  </span>
                </RadioGroupItem>
              ))}
            </RadioGroup>
          </div>
        </div>
        <Button variant="scene" size="icon-lg" data-lead-step="1" aria-label="Next character">
          <Icon node={ChevronRight} class="size-5" />
        </Button>
      </div>
      <i aria-hidden="true" class="mx-4 block h-px bg-(--fg)/14" />
      <ArtCallStage />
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
