import { REPO_URL, starCount } from '@/lib/gallery'
import { GitHubMark, GitHubStar } from '@/lib/icons'
import { cn, plural } from '@/lib/utils'

export function GitHubLink({ id, stars, class: className }: { id: string; stars: number | null; class?: string }) {
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noopener"
      class={cn(
        'group/github inline-flex h-9 items-center gap-2 rounded-sm text-base font-bold whitespace-nowrap text-soft-foreground transition-colors duration-150 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <GitHubMark id={id} class="size-5 flex-none" />
      <span class={stars === null ? 'header-lean:sr-only' : 'sr-only'}>GitHub</span>
      {stars === null ? null : (
        <>
          <span aria-hidden="true" class="inline-flex items-center gap-1.5 header-lean:hidden">
            <span class="tabular-nums" safe>
              {starCount(stars)}
            </span>
            <GitHubStar class="text-star/85 transition-colors duration-150 group-hover/github:text-star" />
          </span>
          <span class="sr-only" safe>
            {plural(stars, 'star')}
          </span>
        </>
      )}
      <span class="sr-only">, opens in a new tab</span>
    </a>
  )
}
