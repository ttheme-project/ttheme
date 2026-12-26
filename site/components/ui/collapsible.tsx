import type { PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { rowVariants } from '@/components/ui/row'
import { cn } from '@/lib/utils'

type PartProps = PropsWithChildren<Omit<JSX.HtmlTag, 'class'> & { class?: string }>

const triggerVariants = cva('cursor-pointer list-none [&::-webkit-details-marker]:hidden', {
  variants: {
    look: {
      plain: '',
      bar: 'flex h-11 items-center gap-2 px-4 text-xs outline-none hover:bg-muted focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
      round:
        'grid size-11 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring group-data-open/collapsible:bg-secondary group-data-open/collapsible:text-foreground',
    },
  },
  defaultVariants: {
    look: 'plain',
  },
})

function Collapsible({ open = false, class: className, ...props }: PartProps & { open?: boolean }) {
  return (
    <details
      data-slot="collapsible"
      open={open}
      data-open={open}
      data-closed={!open}
      class={cn('group/collapsible', className)}
      {...props}
    />
  )
}

function CollapsibleTrigger({
  class: className,
  row,
  look,
  ...props
}: PartProps & { row?: VariantProps<typeof rowVariants>['size'] } & VariantProps<typeof triggerVariants>) {
  return (
    <summary
      data-slot="collapsible-trigger"
      class={cn(triggerVariants({ look }), row ? rowVariants({ size: row }) : null, className)}
      {...props}
    />
  )
}

function CollapsiblePanel(props: PartProps) {
  return <div data-slot="collapsible-panel" {...props} />
}

export { Collapsible, CollapsiblePanel, CollapsibleTrigger }
