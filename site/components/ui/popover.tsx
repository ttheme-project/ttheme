import type { Children, PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

const popoverVariants = cva('m-0 border border-border bg-popover text-popover-foreground shadow-lg inset-auto', {
  variants: {
    variant: {
      panel:
        'hidden max-h-[min(640px,calc(100dvh-120px))] w-[min(400px,calc(100vw-32px))] flex-col overflow-hidden rounded-3xl border-2 border-primary open:flex',
      sheet:
        'hidden max-h-[min(640px,calc(100dvh-120px))] w-[min(400px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border-2 border-primary open:flex',
      card: 'hidden w-[min(440px,calc(100vw-32px))] gap-2.5 rounded-3xl border-2 border-primary p-4 open:grid',
      note: 'hidden w-max max-w-[min(280px,calc(100vw-32px))] rounded-lg px-3 py-2 text-sm text-pretty open:block',
      menu: 'hidden max-h-[calc(100dvh-96px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border-2 border-primary bg-glass-panel backdrop-blur-[24px] backdrop-saturate-130 open:flex',
      dock: 'hidden max-h-[calc(100dvh-62px)] flex-col shadow-none open:flex',
      search: 'hidden h-[min(600px,calc(100dvh-62px))] flex-col shadow-none open:flex',
    },
  },
  defaultVariants: {
    variant: 'panel',
  },
})

const bodyVariants = cva('flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain', {
  variants: {
    inset: {
      none: '',
      padded: 'gap-3 p-4',
      snug: 'gap-0.5 p-2',
    },
  },
  defaultVariants: {
    inset: 'none',
  },
})

type Align = 'start' | 'center' | 'end'

type Side = 'top' | 'bottom'

type Dock = 'start' | 'end'

type PopupAttrs = Omit<JSX.HtmlTag, 'class'> & {
  id: string
  children?: Children
  popover: 'auto' | 'manual'
  'aria-label'?: string
  'data-slot': 'popover'
  'data-closed': true
  'data-side'?: Side
  'data-align'?: Align
  'data-dock'?: Dock
  'data-offset'?: string
  'data-anchor'?: string
}

type TriggerAttrs = Omit<JSX.HtmlButtonTag, 'class'> & {
  class?: string
  children?: Children
  'data-slot': 'popover-trigger'
  'aria-haspopup'?: 'dialog'
  'data-open-on-hover'?: true
  'data-delay'?: string
  'data-close-delay'?: string
}

type PopoverProps = PropsWithChildren<
  VariantProps<typeof popoverVariants> &
    VariantProps<typeof bodyVariants> &
    Omit<JSX.HtmlTag, 'class'> & {
      class?: string
      id: string
      label?: string
      align?: Align
      dock?: Dock
      side?: Side
      offset?: number
      anchor?: string
      manual?: boolean
      foot?: JSX.Element
      render?: (props: PopupAttrs) => JSX.Element
    }
>

function Popover({
  class: className,
  variant = 'panel',
  inset = 'none',
  id,
  label,
  align,
  dock,
  side = 'bottom',
  offset,
  anchor,
  manual = false,
  foot,
  render,
  children,
  ...props
}: PopoverProps) {
  const popup: PopupAttrs = {
    ...props,
    id,
    popover: manual ? 'manual' : 'auto',
    role: label ? 'dialog' : undefined,
    'aria-label': label,
    'data-slot': 'popover',
    'data-closed': true,
    'data-side': align ? side : undefined,
    'data-align': align,
    'data-dock': dock,
    'data-offset': offset === undefined ? undefined : String(offset),
    'data-anchor': anchor,
  }

  if (render) return render({ ...popup, children })
  const scrolls = variant === 'panel' || variant === 'menu' || variant === 'dock'

  return (
    <div {...popup} data-variant={variant} class={cn(popoverVariants({ variant }), className)}>
      {scrolls ? (
        <ScrollArea corners="round" data-dock-body={dock !== undefined} class="flex-1">
          <div class={bodyVariants({ inset })}>{children}</div>
        </ScrollArea>
      ) : (
        children
      )}
      {foot ? foot : null}
    </div>
  )
}

function PopoverTrigger({
  popover,
  dialog = true,
  openOnHover = false,
  delay,
  closeDelay,
  render,
  ...props
}: PropsWithChildren<
  Omit<JSX.HtmlButtonTag, 'class' | 'popover'> & {
    class?: string
    popover: string
    dialog?: boolean
    openOnHover?: boolean
    delay?: number
    closeDelay?: number
    render: (props: TriggerAttrs) => JSX.Element
  }
>) {
  return render({
    type: 'button',
    popovertarget: popover,
    'aria-haspopup': dialog ? 'dialog' : undefined,
    'data-slot': 'popover-trigger',
    'data-open-on-hover': openOnHover ? true : undefined,
    'data-delay': openOnHover && delay !== undefined ? String(delay) : undefined,
    'data-close-delay': openOnHover && closeDelay !== undefined ? String(closeDelay) : undefined,
    ...props,
  })
}

export { Popover, PopoverTrigger }
