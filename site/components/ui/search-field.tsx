import { cva, type VariantProps } from 'class-variance-authority'
import { Search } from 'lucide'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { ShortcutKbd } from '@/components/ui/kbd'
import { Icon } from '@/lib/icons'
import { cn } from '@/lib/utils'

const searchFieldVariants = cva('', {
  variants: {
    size: {
      sm: 'h-8 [&_input]:text-sm',
      md: 'h-9 [&_input]:text-sm',
      default: '',
      lg: 'h-11',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

type SearchFieldProps = Omit<JSX.HtmlInputTag, 'class' | 'type' | 'size'> &
  VariantProps<typeof searchFieldVariants> & {
    class?: string
    shortcut?: string
  }

function SearchField({ class: className, size = 'default', shortcut, ...props }: SearchFieldProps) {
  const key = shortcut?.toUpperCase()

  return (
    <InputGroup class={cn(searchFieldVariants({ size }), className)}>
      <InputGroupAddon>
        <Icon node={Search} />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        spellcheck="false"
        autocomplete="off"
        autocapitalize="none"
        autocorrect="off"
        enterkeyhint="search"
        aria-keyshortcuts={key ? `Meta+${key} Control+${key}` : undefined}
        {...props}
      />
      {shortcut ? (
        <InputGroupAddon align="inline-end">
          <ShortcutKbd letter={shortcut} />
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  )
}

export { SearchField }
