import { createElement } from '@kitajs/html'
import { ArrowUpRight, type IconNode, Star } from 'lucide'
import type { SimpleIcon } from 'simple-icons'
import { cn } from '@/lib/utils'

export function Icon({ node, class: className }: { node: IconNode; class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={className}
    >
      {node.map(([tag, attributes]) => createElement(tag, attributes))}
    </svg>
  )
}

export function BrandIcon({ icon, class: className }: { icon: SimpleIcon; class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      class={className}
    >
      <path d={icon.path} />
    </svg>
  )
}

const GITHUB_BODY =
  'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04L9.05 19.205c.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'

const GITHUB_TAIL =
  'M9.01 21.065c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998L9.6 19.2v1.9z'

export function GitHubMark({ id, class: className }: { id: string; class?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 .297 24 24"
      fill="currentColor"
      aria-hidden="true"
      class={className}
    >
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="25">
        <rect width="24" height="25" fill="white" />
        <path data-github-tail d={GITHUB_TAIL} fill="black" />
      </mask>
      <path d={GITHUB_BODY} mask={`url(#${id})`} />
    </svg>
  )
}

export function GitHubStar({ class: className }: { class?: string } = {}) {
  return <Icon node={Star} class={cn('size-3.5 flex-none fill-current text-star', className)} />
}

export function NewTab({ class: className }: { class?: string }) {
  return (
    <>
      <Icon node={ArrowUpRight} class={className} />
      <span class="sr-only">, opens in a new tab</span>
    </>
  )
}
