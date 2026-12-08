import type { PropsWithChildren } from '@kitajs/html'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH } from '@/lib/gallery'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

export function MarketplaceFrame({ facts, current, children }: PropsWithChildren<{ facts: Facts; current?: string }>) {
  return (
    <div class="ground flex min-h-dvh flex-col">
      <SiteHeader current={BROWSE_PATH} facts={facts} />
      <div class="mx-auto grid w-[min(1280px,calc(100%-40px))] grid-cols-[minmax(0,1fr)]">
        <main id="content" class="grid grid-cols-[minmax(0,1fr)] gap-14 pt-6 pb-24">
          {children}
        </main>
      </div>
      <SiteFooter facts={facts} current={current} />
    </div>
  )
}
