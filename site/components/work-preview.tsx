import { ArrowRight } from 'lucide'
import { LinkButton } from '@/components/ui/button'
import { palettePath } from '@/lib/gallery'
import { Icon } from '@/lib/icons'
import { sceneLines, SCENES, useOf } from '@/lib/sessions'
import { shortName, type Theme } from '@/lib/themes'
import { cn } from '@/lib/utils'
import { wearStyle } from '@/lib/wear'
import { CommandRow } from './command-row'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

const COLS = 48

export function windowTitle(theme: Theme): string {
  return `${theme.name}${theme.work ? ` / ${theme.work.name}` : ''}`
}

export function UseRow({ theme, add }: { theme: Theme; add: string | null }) {
  return (
    <>
      {add === null ? null : (
        <CommandRow command={`ttheme marketplace add ${add}`} class="max-w-115 flex-[1_1_18rem]" />
      )}
      <CommandRow command={`ttheme use ${shortName(theme.id)}`} class="max-w-115 flex-[1_1_18rem]" />
      <LinkButton href={palettePath(theme)} size="md">
        Open This Palette
        <Icon node={ArrowRight} />
      </LinkButton>
    </>
  )
}

export function WorkPreview({ theme, add }: { theme: Theme; add: string | null }) {
  const use = useOf(theme)

  return (
    <section aria-label="preview" class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <TerminalFrame raised recolor data-worn style={wearStyle(theme)} title={windowTitle(theme)}>
        <div class="@container">
          <div class="grid gap-px bg-[color-mix(in_oklab,var(--bg)_55%,black)] @min-[46rem]:grid-cols-[minmax(26rem,1fr)_minmax(0,1fr)]">
            {SCENES.map((scene) => (
              <TerminalScreen
                lines={sceneLines(scene, use)}
                cols={COLS}
                class={cn(
                  'min-h-42 bg-(--bg) px-4 pt-3.5 pb-4 @min-[46rem]:px-5',
                  (scene === 'git' || scene === 'test') && 'hidden @min-[46rem]:block',
                )}
              />
            ))}
          </div>
        </div>
      </TerminalFrame>
      <div data-use class="flex flex-wrap items-center gap-3">
        <UseRow theme={theme} add={add} />
      </div>
    </section>
  )
}
