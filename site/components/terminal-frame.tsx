import type { PropsWithChildren } from '@kitajs/html'
import { cn } from '@/lib/utils'
import { WindowMode } from './window-mode'

const LIGHTS = ['#ff5f57', '#febc2e', '#28c840']

export const WINDOW_TITLE = 'min-w-0 flex-1 truncate text-center font-mono text-xs text-(--fg)/70'

function Lights({ class: className }: { class?: string }) {
  return (
    <span aria-hidden="true" class={cn('flex gap-2', className)}>
      {LIGHTS.map((color) => (
        <i class="size-3 rounded-full forced-color-adjust-none" style={`background:${color}`} />
      ))}
    </span>
  )
}

export function TerminalFrame({
  title,
  heading,
  tabs,
  controls,
  mode = false,
  raised = false,
  recolor = false,
  roomy = false,
  class: className,
  children,
  ...props
}: PropsWithChildren<
  Omit<JSX.HtmlTag, 'class' | 'title'> & {
    title?: string
    heading?: JSX.Element
    tabs?: JSX.Element
    controls?: JSX.Element
    mode?: boolean
    raised?: boolean
    recolor?: boolean
    roomy?: boolean
    class?: string
  }
>) {
  return (
    <div
      {...props}
      data-slot="terminal-frame"
      data-recolor={recolor ? '' : undefined}
      class={cn(
        'overflow-hidden rounded-lg bg-(--bg) text-(--fg) ring-1 ring-border',
        raised && 'shadow-lg',
        className,
      )}
    >
      {tabs && heading ? (
        <div data-window-bar class="select-none">
          <Lights />
          {heading}
          {tabs}
        </div>
      ) : tabs ? (
        <div class="flex h-10 flex-none items-center gap-3 pr-1.5 pl-3.5 select-none">
          <Lights class="flex-none" />
          {tabs}
          {controls ? controls : null}
          {mode ? <WindowMode /> : null}
        </div>
      ) : (
        <div class={cn('relative flex min-h-9.5 flex-none items-center gap-2 py-1 pr-1 pl-3.5', roomy && 'min-h-11')}>
          <Lights />
          {heading ? (
            heading
          ) : (
            <span data-window-title class={WINDOW_TITLE} translate="no" safe>
              {title ?? ''}
            </span>
          )}
          {controls ? controls : null}
          {mode ? <WindowMode /> : null}
        </div>
      )}
      {children}
    </div>
  )
}
