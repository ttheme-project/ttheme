import type { PropsWithChildren } from '@kitajs/html'
import { Check, Image, ImageUp } from 'lucide'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup } from '@/components/ui/toggle-group'
import { luminance } from '@/lib/gate'
import { Icon } from '@/lib/icons'
import type { Offer, PicksView } from '@/lib/picks'
import type { Hex } from '../../src/core/color.ts'

const MOODS = [
  ['faithful', 'Original'],
  ['soft', 'Soft'],
  ['vivid', 'Vivid'],
] as const

const SWATCHES = 'grid grid-cols-8 gap-2'

const swatchStyle = (hex: Hex) => `--swatch:${hex};color:${luminance(hex) > 0.3 ? '#0b0d12' : '#f1f2f4'}`

export function PictureDrop() {
  return (
    <button
      type="button"
      data-picture-open
      class="flex w-full items-center gap-3 rounded-lg border border-dashed border-input px-3.5 py-3 text-left transition-colors duration-150 outline-none hover:border-primary hover:bg-muted focus-visible:border-solid focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon node={Image} class="size-5 flex-none text-primary" />
      <span class="grid min-w-0 gap-0.5">
        <b class="text-sm font-semibold">From a picture</b>
        <span class="text-xs text-muted-foreground">
          <span class="pointer-coarse:hidden">Drop, paste or choose one. </span>
          It stays in your browser
        </span>
      </span>
    </button>
  )
}

export function PictureInput() {
  return (
    <>
      <p
        data-picture-problem
        role="status"
        hidden
        class="border-b border-border px-pane py-3 text-sm text-muted-foreground data-bad:text-destructive"
      />
      <input type="file" accept="image/*" data-picture-input hidden aria-label="a picture" />
    </>
  )
}

export function PictureVeil() {
  return (
    <div
      data-picture-veil
      aria-hidden="true"
      class="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-glass opacity-0 backdrop-blur-[14px] transition-opacity duration-150 in-data-dropping:opacity-100"
    >
      <span class="flex items-center gap-3 rounded-lg border-2 border-primary bg-popover px-6 py-4 text-base font-semibold shadow-lg">
        <Icon node={Image} class="size-5 text-primary" />
        Drop the picture
      </span>
    </div>
  )
}

function PickLine({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <span class="flex items-center justify-between gap-3 text-sm">
      <span class="text-soft-foreground" safe>
        {label}
      </span>
      <b class="font-mono text-xs font-semibold tabular-nums">{children}</b>
    </span>
  )
}

function OtherColor({ offer }: { offer: Offer }) {
  return (
    <Toggle
      variant="swatch"
      value={offer.hex}
      pressed={offer.used}
      disabled={offer.main}
      data-picture-other
      data-left={offer.left ? '' : undefined}
      aria-label={offer.hex}
      translate="no"
      style={swatchStyle(offer.hex)}
    >
      <Icon node={Check} />
    </Toggle>
  )
}

export function PictureColors({ view }: { view: PicksView }) {
  const { main, offers, used, left } = view

  return (
    <>
      <div class="grid gap-2">
        <PickLine label="Main color">
          <span translate="no" safe>
            {main}
          </span>
        </PickLine>
        <ToggleGroup label="main color" data-picture-main class={SWATCHES}>
          {offers.map((offer) => (
            <Toggle
              variant="swatch"
              value={offer.hex}
              pressed={offer.main}
              aria-label={offer.hex}
              translate="no"
              style={swatchStyle(offer.hex)}
            >
              <Icon node={Check} />
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      <div class="grid gap-2">
        <PickLine label="Other colors">{used}</PickLine>
        <fieldset aria-label="other colors" class={SWATCHES}>
          {offers.map((offer) => (
            <OtherColor offer={offer} />
          ))}
        </fieldset>
        {left.length > 0 ? (
          <p role="status" class="text-xs text-warning">
            No slot left for{' '}
            <code translate="no" class="font-mono" safe>
              {left.join(', ')}
            </code>
          </p>
        ) : null}
      </div>
    </>
  )
}

export function PicturePanel() {
  return (
    <div data-start-part="picture" hidden class="grid gap-4 px-pane pt-3 motion-safe:animate-enter">
      <div class="grid gap-2">
        <div class="flex items-center gap-2 text-sm">
          <span class="text-soft-foreground">Picture</span>
          <span class="ml-auto text-xs text-muted-foreground">Click to add a color</span>
          <Button
            variant="ghost"
            size="icon-sm"
            data-picture-open
            aria-label="another picture"
            title="Another picture"
            class="-mr-1.5"
          >
            <Icon node={ImageUp} />
          </Button>
        </div>
        <button
          type="button"
          data-picture-spot
          aria-label="add a color of the picture, the arrow keys move the mark"
          class="relative block w-fit cursor-crosshair touch-manipulation justify-self-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <canvas data-picture class="block max-h-72 max-w-full rounded-lg" />
          <i data-picture-mark data-slot="picker-thumb" data-place="plane" aria-hidden="true" hidden />
        </button>
      </div>
      <div data-picture-colors class="contents" />
      <div class="grid gap-2">
        <span class="text-sm text-soft-foreground">Mood</span>
        <ToggleGroup
          label="mood"
          data-picture-mood
          class="flex h-8 items-center gap-0.5 rounded-full border border-border bg-muted/65 p-0.5"
        >
          {MOODS.map(([mood, label]) => (
            <Toggle
              value={mood}
              pressed={mood === 'faithful'}
              class="h-full flex-1 rounded-full text-sm font-medium text-soft-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm aria-pressed:ring-1 aria-pressed:ring-border forced-colors:aria-pressed:bg-[Highlight] forced-colors:aria-pressed:text-[HighlightText]"
            >
              {label}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
