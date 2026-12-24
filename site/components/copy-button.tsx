import type { PropsWithChildren } from '@kitajs/html'
import { Check, type IconNode } from 'lucide'
import { Button } from '@/components/ui/button'
import { Icon } from '@/lib/icons'

const SIZES = { outline: 'sm', plain: 'bare' } as const

export function CopyButton({
  text,
  icon,
  look = 'outline',
  children,
}: PropsWithChildren<{ text: string; icon: IconNode; look?: keyof typeof SIZES }>) {
  return (
    <Button variant={look} size={SIZES[look]} class="group/copy" data-copy={text} data-copy-hold="1200">
      <Icon node={icon} class="group-data-copied/copy:hidden" />
      <Icon node={Check} class="hidden group-data-copied/copy:block" />
      {children}
    </Button>
  )
}
