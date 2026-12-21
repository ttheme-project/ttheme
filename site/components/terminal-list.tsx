import { ArrowRight, Terminal } from 'lucide'
import { siGithub } from 'simple-icons'
import { LinkButton } from '@/components/ui/button'
import { REPO_URL } from '@/lib/gallery'
import { BrandIcon, Icon, NewTab } from '@/lib/icons'
import { TERMINALS } from '../../src/core/terminals.ts'

const REQUEST_URL = `${REPO_URL}/issues/new?template=2-feature-request.yml`

function TerminalIcon({ src }: { src: string | undefined }) {
  return src ? (
    <img
      src={src}
      alt=""
      width="64"
      height="64"
      loading="lazy"
      decoding="async"
      class="size-16 object-contain drop-shadow-md max-[640px]:size-12"
    />
  ) : (
    <span aria-hidden="true" class="grid size-16 place-items-center max-[640px]:size-12">
      <span class="grid size-13 place-items-center rounded-xl bg-muted shadow-sm ring-1 ring-border max-[640px]:size-10">
        <Icon node={Terminal} class="size-7 text-soft-foreground max-[640px]:size-5" />
      </span>
    </span>
  )
}

export function TerminalName({ name, url, src }: { name: string; url: string; src: string | undefined }) {
  return (
    <a href={url} target="_blank" rel="noopener" class="inline-flex items-center gap-2 whitespace-nowrap">
      {src ? (
        <img src={src} alt="" width="18" height="18" loading="lazy" decoding="async" class="size-4.5 object-contain" />
      ) : (
        <span aria-hidden="true" class="grid size-4.5 place-items-center rounded-sm bg-muted ring-1 ring-border">
          <Icon node={Terminal} class="size-3 text-soft-foreground" />
        </span>
      )}
      <span translate="no" safe>
        {name}
      </span>
      <NewTab class="-ml-1 size-3 text-muted-foreground" />
    </a>
  )
}

export function TerminalList({ icons }: { icons: Record<string, string> }) {
  return (
    <section aria-labelledby="terminals" class="grid gap-6 py-12">
      <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div class="grid gap-2">
          <h2 id="terminals" class="font-display text-display-lg font-black">
            Works with your terminal
          </h2>
          <p class="text-soft-foreground">
            One{' '}
            <code translate="no" class="font-mono">
              init
            </code>{' '}
            sets up every terminal you pick, and each tab keeps its own colors.
          </p>
        </div>
        <a
          href="/docs/reference/terminals"
          class="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          See what each one can do
          <Icon node={ArrowRight} class="size-3.5" />
        </a>
      </div>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-2 max-[640px]:grid-cols-4 max-[640px]:gap-x-1">
        {TERMINALS.map((terminal) => {
          const words = terminal.name.split(' ')
          const last = words.pop() ?? ''

          return (
            <li class="flex">
              <a
                href={terminal.url}
                target="_blank"
                rel="noopener"
                translate="no"
                class="group/terminal flex min-w-0 flex-1 flex-col items-center gap-3 rounded-3xl border border-transparent px-1 pt-4.5 pb-3.5 text-center outline-none transition-[translate,background-color,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-input hover:bg-muted hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0 max-[640px]:gap-2 max-[640px]:pt-3 max-[640px]:pb-2.5"
              >
                <TerminalIcon src={terminal.id === 'terminal-app' ? undefined : icons[terminal.id]} />
                <span class="text-sm font-medium text-foreground max-[640px]:text-xs">
                  {words.length > 0 ? <span safe>{`${words.join(' ')} `}</span> : null}
                  <span class="whitespace-nowrap">
                    <span safe>{last}</span>
                    <NewTab class="ml-0.75 inline-block size-3 align-middle text-muted-foreground group-hover/terminal:text-primary" />
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
      <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl border border-dashed border-input px-6 py-5">
        <div class="grid gap-1">
          <p class="font-display text-base font-extrabold">Missing your terminal?</p>
          <p class="text-sm text-soft-foreground">Tell us which terminal you'd like ttheme to support.</p>
        </div>
        <LinkButton variant="outline" href={REQUEST_URL} target="_blank" rel="noopener">
          <BrandIcon icon={siGithub} class="size-4" />
          <span>
            Request a{' '}
            <span class="whitespace-nowrap">
              terminal
              <NewTab class="ml-1 inline-block size-3.5 align-middle" />
            </span>
          </span>
        </LinkButton>
      </div>
    </section>
  )
}
