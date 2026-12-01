import { siGithub } from 'simple-icons'
import { LinkButton } from '@/components/ui/button'
import { REPO_URL, starCount } from '@/lib/gallery'
import { BrandIcon, GitHubStar, NewTab } from '@/lib/icons'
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
        'h-8 justify-start gap-2',
        large ? 'h-11 px-4' : 'header-short:w-8 header-short:justify-center header-short:px-0',
      )}
    >
      <BrandIcon icon={siGithub} />
      <span class={stars === null ? 'header-short:sr-only' : 'sr-only'}>GitHub</span>
      {stars === null ? null : (
        <>
          <span aria-hidden="true" class="inline-flex items-center gap-1.5 header-short:hidden">
            <GitHubStar />
            <span class="font-bold text-foreground tabular-nums" safe>
              {starCount(stars)}
            </span>
          </span>
          <span class="sr-only" safe>
            {plural(stars, 'star')}
          </span>
        </>
      )}
      {stars === null ? <NewTab class="header-short:hidden" /> : <span class="sr-only">, opens in a new tab</span>}
    </LinkButton>
  )
}
