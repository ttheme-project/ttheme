import type { PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

type PartProps = PropsWithChildren<Omit<JSX.HtmlTag, 'class'> & { class?: string }>

const emptyVariants = cva('text-center text-muted-foreground', {
  variants: {
    size: {
      row: 'px-2.5 py-6 text-sm',
      block: 'grid justify-items-center gap-1.5 px-4 py-10',
    },
  },
  defaultVariants: {
    size: 'row',
  },
})

function Empty({ class: className, size = 'row', ...props }: PartProps & VariantProps<typeof emptyVariants>) {
  return <div data-slot="empty" data-size={size} class={cn(emptyVariants({ size }), className)} {...props} />
}

function EmptyTitle({ class: className, ...props }: PartProps) {
  return <strong data-slot="empty-title" class={cn('block font-semibold text-foreground', className)} {...props} />
}

function EmptyFace(props: Omit<JSX.HtmlTag, 'class'>) {
  return (
    <span data-slot="empty-face" aria-hidden="true" translate="no" {...props}>
      ( ˘ω˘ )
    </span>
  )
}

function EmptyActions({ class: className, ...props }: PartProps) {
  return <span data-slot="empty-actions" class={cn('mt-2 flex flex-wrap justify-center gap-2', className)} {...props} />
}

export { Empty, EmptyActions, EmptyFace, EmptyTitle, emptyVariants }
