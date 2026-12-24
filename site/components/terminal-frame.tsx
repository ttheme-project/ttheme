import { escapeHtml, type PropsWithChildren } from '@kitajs/html'
import { cn } from '@/lib/utils'
import { WindowMode } from './window-mode'

const LIGHTS = ['#ff5f57', '#febc2e', '#28c840']

function Lights() {
  return (
    <span data-window-lights aria-hidden="true">
      {LIGHTS.map((color) => (
        <i class="size-3 rounded-full forced-color-adjust-none" style={`background:${color}`} />
      ))}
    </span>
  )
}

export function TerminalFrame({
  title = '',
  heading,
  tabs,
  controls,
  mode = false,
  raised = false,
  recolor = false,
  decorative = false,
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
    decorative?: boolean
    class?: string
  }
>) {
  const named = heading !== undefined || title !== ''

  return (
    <div
      {...props}
      data-slot="terminal-frame"
      data-recolor={recolor ? '' : undefined}
      class={cn(
        '@container overflow-hidden rounded-lg bg-(--bg) text-(--fg) ring-1 ring-border',
        raised && 'shadow-lg',
        className,
      )}
    >
      <div data-window-bar={tabs ? (named ? 'both' : 'tabs') : 'title'}>
        <Lights />
        {named ? (
          <span data-window-title aria-hidden={decorative ? 'true' : undefined} translate="no">
            {heading ? heading : escapeHtml(title)}
          </span>
        ) : null}
        {tabs ? <div data-window-tabs>{tabs}</div> : null}
        {controls || mode ? (
          <div data-window-controls>
            {controls ? controls : null}
            {mode ? <WindowMode /> : null}
          </div>
        ) : null}
      </div>
      {children}
    </div>
  )
}
