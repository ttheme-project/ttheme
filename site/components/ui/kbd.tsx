import type { PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const kbdVariants = cva(
  "pointer-events-none inline-flex w-fit items-center justify-center font-sans text-2xs font-medium text-muted-foreground select-none [&_svg:not([class*='size-'])]:size-3",
  {
    variants: {
      variant: {
        key: 'h-5 min-w-5 gap-1 rounded-sm bg-muted px-1.25 inset-ring inset-ring-border',
        bare: 'gap-0.5',
        cap: 'h-10 min-w-11 rounded-xl bg-foreground px-4 font-mono text-base font-bold text-background shadow-lg max-[900px]:h-8.5 max-[900px]:min-w-9.5 max-[900px]:px-3 max-[900px]:text-sm',
      },
    },
    defaultVariants: {
      variant: 'key',
    },
  },
)

function Kbd({
  class: className,
  variant,
  ...props
}: PropsWithChildren<VariantProps<typeof kbdVariants> & Omit<JSX.HtmlTag, 'class'> & { class?: string }>) {
  return <kbd data-slot="kbd" translate="no" class={cn(kbdVariants({ variant }), className)} {...props} />
}

function ShortcutKbd({
  letter,
  variant,
  class: className,
}: VariantProps<typeof kbdVariants> & { letter: string; class?: string }) {
  return (
    <Kbd variant={variant} class={className}>
      <span data-key="apple">⌘</span>
      <span data-key="other">ctrl</span>
      <span safe>{letter}</span>
    </Kbd>
  )
}

export { Kbd, ShortcutKbd }
