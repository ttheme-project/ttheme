import type { PropsWithChildren } from '@kitajs/html'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const scrollAreaVariants = cva('relative isolate min-w-0', {
  variants: {
    axis: {
      y: 'flex min-h-0 flex-col',
      x: '',
      both: 'flex min-h-0 flex-col [--bar-end:--spacing(5)] [--bar-start:--spacing(1.5)]',
    },
    corners: {
      square: '',
      top: '[--bar-start:--spacing(4)]',
      bottom: '[--bar-end:--spacing(4)]',
      round: '[--bar-end:--spacing(4)] [--bar-start:--spacing(4)]',
      inset: '[--bar-end:--spacing(5)] [--bar-start:--spacing(5)]',
    },
  },
  defaultVariants: {
    axis: 'y',
    corners: 'square',
  },
})

function ScrollBar({
  orientation = 'vertical',
  page = false,
  ticks = false,
}: {
  orientation?: 'vertical' | 'horizontal'
  page?: boolean
  ticks?: boolean
}) {
  return (
    <scroll-bar
      data-slot="scroll-bar"
      data-page={page}
      data-orientation={orientation}
      data-marked={ticks}
      aria-hidden="true"
    >
      {ticks || orientation === 'vertical' ? <i data-slot="scroll-trail" /> : null}
      {ticks ? (
        <>
          <i data-slot="scroll-ticks" />
          <span data-slot="scroll-name" translate="no" />
        </>
      ) : null}
    </scroll-bar>
  )
}

function ScrollArea({
  axis = 'y',
  corners = 'square',
  ticks = false,
  class: className,
  children,
  ...props
}: PropsWithChildren<
  Omit<JSX.HtmlTag, 'class'> & {
    axis?: 'y' | 'x' | 'both'
    corners?: 'square' | 'top' | 'bottom' | 'round' | 'inset'
    ticks?: boolean
    class?: string
  }
>) {
  return (
    <div
      data-slot="scroll-area"
      data-axis={axis}
      class={cn(scrollAreaVariants({ axis, corners }), className)}
      {...props}
    >
      {children}
      {axis === 'x' ? null : <ScrollBar ticks={ticks} />}
      {axis === 'y' ? null : <ScrollBar orientation="horizontal" ticks={ticks} />}
    </div>
  )
}

export { ScrollArea, ScrollBar }
