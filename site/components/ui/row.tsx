import type { PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const rowVariants = cva(
  'flex w-full min-w-0 items-center gap-2.5 border-y border-transparent bg-clip-padding px-2.5 text-left text-sm text-soft-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:inset-ring-2 focus-visible:inset-ring-ring',
  {
    variants: {
      size: {
        sm: 'h-8 font-display font-extrabold',
        md: 'h-9 font-semibold',
        lg: 'h-11 font-semibold',
      },
      look: {
        place:
          "lit rounded-lg [&[aria-current]]:bg-transparent [&[aria-current]]:text-foreground [&[aria-current]]:before:opacity-100 [&[aria-current]]:after:ml-auto [&[aria-current]]:after:size-1.5 [&[aria-current]]:after:flex-none [&[aria-current]]:after:rounded-full [&[aria-current]]:after:bg-primary [&[aria-current]]:after:content-['']",
        person:
          'badge-check rounded-full [--check-left:--spacing(5.5)] [--check-top:--spacing(3.5)] [&[aria-current]]:bg-(--mark0) [&[aria-current]]:text-(--bg) [&[aria-current]]:focus-visible:inset-shadow-[0_0_0_2px_var(--mark0)] [&[aria-current]]:focus-visible:inset-ring-4 [&[aria-current]]:focus-visible:inset-ring-(--bg)',
      },
    },
    defaultVariants: {
      size: 'md',
      look: 'place',
    },
  },
)

type RowLinkProps = PropsWithChildren<
  VariantProps<typeof rowVariants> & Omit<JSX.HtmlAnchorTag, 'class'> & { class?: string; href: string }
>

function RowLink({ class: className, size, look, ...props }: RowLinkProps) {
  // eslint-disable-next-line jsx-a11y/anchor-has-content -- its content comes in through the children in props
  return <a data-slot="row" data-size={size ?? 'md'} class={cn(rowVariants({ size, look }), className)} {...props} />
}

export { RowLink, rowVariants }
