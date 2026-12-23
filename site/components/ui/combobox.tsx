import type { PropsWithChildren } from '@kitajs/html'
import { cva, type VariantProps } from 'class-variance-authority'
import { emptyVariants } from '@/components/ui/empty'
import { cn } from '@/lib/utils'

type PartProps = PropsWithChildren<Omit<JSX.HtmlTag, 'class'> & { class?: string }>

const comboboxItemVariants = cva('', {
  variants: {
    variant: {
      plain: '',
      pill: 'group/pill relative min-w-0 rounded-full outline-none data-highlighted:bg-primary data-highlighted:text-primary-foreground',
      action:
        'group/pill relative rounded-full text-primary outline-none data-highlighted:bg-primary data-highlighted:text-primary-foreground',
    },
  },
  defaultVariants: {
    variant: 'plain',
  },
})

function Combobox({
  class: className,
  value,
  filter = true,
  grid = false,
  ...props
}: PartProps & { value?: string; filter?: boolean; grid?: boolean }) {
  return (
    <div
      data-slot="combobox"
      data-value={value}
      data-filter={filter ? undefined : 'off'}
      data-grid={grid}
      class={cn('contents', className)}
      {...props}
    />
  )
}

function ComboboxInput({ list, label, ...props }: Omit<JSX.HtmlInputTag, 'list'> & { list: string; label: string }) {
  return (
    <input
      type="search"
      role="combobox"
      aria-controls={list}
      aria-expanded="true"
      aria-autocomplete="list"
      aria-label={label}
      autocomplete="off"
      autocapitalize="none"
      autocorrect="off"
      spellcheck="false"
      data-slot="combobox-input"
      {...props}
    />
  )
}

function ComboboxList({ label, grid = false, ...props }: PartProps & { id: string; label: string; grid?: boolean }) {
  return <div role={grid ? 'grid' : 'listbox'} aria-label={label} tabindex="-1" data-slot="combobox-list" {...props} />
}

function ComboboxGroup({
  class: className,
  label,
  grid = false,
  ...props
}: PartProps & { label?: string; grid?: boolean }) {
  return grid ? (
    <div role="rowgroup" aria-label={label} data-slot="combobox-group" class={className} {...props} />
  ) : (
    <fieldset
      aria-label={label}
      data-slot="combobox-group"
      class={cn('m-0 min-w-0 border-0 p-0', className)}
      {...props}
    />
  )
}

function ComboboxRow(props: PartProps) {
  // eslint-disable-next-line ttheme/use-focusable-interactive -- a row only holds the cells, and the focus stays in the input
  return <div role="row" data-slot="combobox-row" {...props} />
}

function ComboboxItem({
  class: className,
  variant = 'plain',
  value,
  text,
  selected = false,
  ...props
}: PropsWithChildren<
  VariantProps<typeof comboboxItemVariants> &
    Omit<JSX.HtmlButtonTag, 'class' | 'value'> & {
      class?: string
      id: string
      value: string
      text: string
      selected?: boolean
    }
>) {
  return (
    <button
      type="button"
      role="option"
      tabindex="-1"
      aria-selected={String(selected)}
      data-slot="combobox-item"
      data-value={value}
      data-text={text}
      data-selected={selected}
      class={cn(comboboxItemVariants({ variant }), className)}
      {...props}
    />
  )
}

function ComboboxCell({
  class: className,
  variant = 'plain',
  value,
  text,
  ...props
}: PartProps & VariantProps<typeof comboboxItemVariants> & { id: string; value: string; text: string }) {
  return (
    // eslint-disable-next-line ttheme/use-focusable-interactive -- the focus stays in the input, which names this cell
    <div
      role="gridcell"
      aria-selected="false"
      data-slot="combobox-item"
      data-value={value}
      data-text={text}
      class={cn(comboboxItemVariants({ variant }), className)}
      {...props}
    />
  )
}

function ComboboxAside(props: PartProps) {
  // eslint-disable-next-line ttheme/use-focusable-interactive -- it only holds controls, which take the focus themselves
  return <div role="gridcell" data-slot="combobox-aside" {...props} />
}

function ComboboxEmpty({ class: className, ...props }: PartProps) {
  return <p data-slot="combobox-empty" hidden class={cn(emptyVariants(), className)} {...props} />
}

export {
  Combobox,
  ComboboxAside,
  ComboboxCell,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxRow,
}
