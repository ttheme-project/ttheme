import type { PropsWithChildren } from '@kitajs/html'
import { Check, type IconNode } from 'lucide'
import { Button } from '@/components/ui/button'
import { Icon } from '@/lib/icons'

export function CopyButton({ text, icon, children }: PropsWithChildren<{ text: string; icon: IconNode }>) {
  return (
    <Button variant="outline" size="sm" class="group/copy" data-copy={text} data-copy-hold="1200">
      <Icon node={icon} class="group-data-copied/copy:hidden" />
      <Icon node={Check} class="hidden group-data-copied/copy:block" />
      {children}
    </Button>
  )
}
