import type { Facts } from '@/lib/facts'
import { BROWSE_PATH } from '@/lib/gallery'
import { cn } from '@/lib/utils'
import { Crumbs } from './page-head'
import { Side, SIDE_GRID, SideMain, SidePage } from './side-page'

const NAMES = [112, 84, 138, 96, 124, 76]

export function WorkOpening({ facts, path, whole }: { facts: Facts; path: string; whole: string }) {
  return (
    <SidePage facts={facts} current={BROWSE_PATH} foot={path}>
      <work-opening data-whole={whole} aria-busy="true" class={cn(SIDE_GRID, 'min-h-dvh')}>
        <Side
          label="characters"
          class="pt-32"
          head={
            <>
              <div class="grid grid-cols-[minmax(0,1fr)] gap-1.5 side:ml-2.5">
                <Crumbs trail={[{ label: 'Browse', href: BROWSE_PATH }, { label: 'Works' }]} />
                <i class="my-2 h-7 w-44 rounded-sm" />
                <i class="my-1 h-3 w-28 rounded-sm" />
              </div>
              <i class="h-9 w-full max-w-56 justify-self-end rounded-lg side:mt-7.5 side:max-w-none" />
            </>
          }
        >
          <div class="flex gap-4 overflow-hidden not-side:h-38 side:grid side:gap-0">
            {NAMES.map((width) => (
              <span class="grid justify-items-center gap-3 side:flex side:h-12.5 side:items-center side:px-2.5">
                <i class="size-19 rounded-full side:size-8" />
                <i class="h-2.5 rounded-sm not-side:max-w-14" style={`width:${width}px`} />
              </span>
            ))}
          </div>
        </Side>
        <SideMain class="gap-3.5 side:pt-108">
          <h1 class="sr-only">Opening a work</h1>
          <i class="my-1 h-7 w-48 rounded-sm" />
          <i class="my-1 h-3 w-full max-w-120 rounded-sm" />
          <i class="my-1 h-3 w-full max-w-80 rounded-sm" />
          <noscript>
            <a href={whole} class="text-primary underline">
              Open It
            </a>
          </noscript>
        </SideMain>
      </work-opening>
    </SidePage>
  )
}
