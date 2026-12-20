import { LinkButton } from '@/components/ui/button'
import { REPO_URL, starCount } from '@/lib/gallery'
import { GitHubMark, GitHubStar, NewTab } from '@/lib/icons'
import { cn, plural } from '@/lib/utils'

export function GitHubLink({ stars, large = false }: { stars: number | null; large?: boolean }) {
  return (
    <LinkButton
      variant="raised"
      size="sm"
      href={REPO_URL}
      target="_blank"
      rel="noopener"
      class={cn(
        'h-10 justify-start gap-2 pr-3 pl-0.75 text-base',
        large ? 'h-11 pr-4' : 'header-short:w-10 header-short:pr-0 header-tight:w-10 header-tight:pr-0',
      )}
    >
      <GitHubMark id={large ? 'github-mark-drawer' : 'github-mark-header'} class={large ? 'size-9' : 'size-8'} />
      <span class={stars === null ? 'header-short:sr-only header-tight:sr-only' : 'sr-only'}>GitHub</span>
      {stars === null ? null : (
        <>
          <span aria-hidden="true" class="inline-flex items-center gap-1.5 header-short:hidden header-tight:hidden">
            <span class="font-bold tabular-nums" safe>
              {starCount(stars)}
            </span>
            <GitHubStar class="size-4 text-star/85 transition-colors duration-150 group-hover/button:text-star" />
          </span>
          <span class="sr-only" safe>
            {plural(stars, 'star')}
          </span>
        </>
      )}
      <NewTab class="size-3.5 text-muted-foreground header-short:hidden header-menu:hidden" />
    </LinkButton>
  )
}
