import type { Children, PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const toggleVariants = cva('', {
  variants: {
    variant: {
      row: "lit flex h-8 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border-y border-transparent bg-clip-padding px-2.5 text-left text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring aria-pressed:bg-transparent aria-pressed:text-foreground aria-pressed:before:opacity-100 aria-pressed:after:ml-auto aria-pressed:after:size-1.5 aria-pressed:after:flex-none aria-pressed:after:rounded-full aria-pressed:after:bg-primary aria-pressed:after:content-['']",
      swatch:
        'relative grid aspect-square w-full cursor-pointer place-items-center rounded-md bg-(--swatch) inset-ring inset-ring-black/14 transition-[scale,opacity,border-radius] duration-150 outline-none forced-color-adjust-none hover:scale-108 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-94 data-left:outline-1 data-left:outline-offset-2 data-left:outline-warning data-left:outline-dashed disabled:pointer-events-none disabled:scale-60 disabled:opacity-50 [&>svg]:size-4 [&>svg]:scale-50 [&>svg]:stroke-3 [&>svg]:opacity-0 [&>svg]:transition-[scale,opacity] [&>svg]:duration-150 aria-pressed:[&>svg]:scale-100 aria-pressed:[&>svg]:opacity-100',
    },
  },
})

type ToggleAttrs = Omit<JSX.HtmlButtonTag, 'class' | 'value'> & {
  class?: string
  children?: Children
  'aria-pressed': 'true' | 'false'
  'data-pressed': boolean
  'data-slot': 'toggle'
  'data-value'?: string
}

function Toggle({
  pressed = false,
  value,
  render,
  variant,
  class: className,
  ...props
}: PropsWithChildren<
  Omit<JSX.HtmlButtonTag, 'class' | 'value'> &
    VariantProps<typeof toggleVariants> & {
      class?: string
      pressed?: boolean
      value?: string
      render?: (props: ToggleAttrs) => JSX.Element
    }
>) {
  const merged = cn(toggleVariants({ variant }), className)

  const toggle: ToggleAttrs = {
    type: 'button',
    ...props,
    ...(merged ? { class: merged } : {}),
    'aria-pressed': pressed ? 'true' : 'false',
    'data-pressed': pressed,
    'data-slot': 'toggle',
    'data-value': value,
  }

  // eslint-disable-next-line react/button-has-type -- toggle sets type to button before the props it spreads
  return render ? render(toggle) : <button {...toggle} />
}

export { Toggle }
