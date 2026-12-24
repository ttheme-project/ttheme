import { escapeHtml, type PropsWithChildren } from '@kitajs/html'
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Info, Menu, TableOfContents } from 'lucide'
import { siGithub } from 'simple-icons'
import { Button, LinkButton } from '@/components/ui/button'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Empty, EmptyFace } from '@/components/ui/empty'
import { Popover, PopoverTrigger } from '@/components/ui/popover'
import { RowLink } from '@/components/ui/row'
import { ScrollArea } from '@/components/ui/scroll-area'
import { SearchField } from '@/components/ui/search-field'
import { type DocLink, DOCS, DOCS_HOME, DOCS_PATH, REPOSITORY } from '@/lib/docs'
import type { Facts } from '@/lib/facts'
import { BrandIcon, Icon, NewTab } from '@/lib/icons'
import type { Heading } from '@/lib/markdown'
import { ORIGIN } from '@/lib/seo'
import { DocGroupIcon } from './doc-group-icon'
import { GLASS } from './glass'
import { SiteFooter } from './site-footer'
import { SiteHeader } from './site-header'

function termsOf(title: string, label: string, toc: Heading[]): string {
  return [title, label, ...toc.map((heading) => heading.text)].join(' ').toLowerCase()
}

function DocsNav({ path }: { path: string }) {
  return (
    <Popover
      id="docs-menu"
      render={(props) => (
        <nav
          {...props}
          aria-label="docs"
          class={`${GLASS} top-31.5 left-5 m-0 max-h-[calc(100dvh-10rem)] w-72 max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-3xl text-foreground shadow-lg inset-auto open:flex docs-side:sticky docs-side:top-(--header) docs-side:left-auto docs-side:-ml-(--bleed) docs-side:flex docs-side:max-h-[min(100dvh_-_var(--header),var(--docs-room,100dvh))] docs-side:w-auto docs-side:max-w-none docs-side:pt-4 docs-side:self-start docs-side:rounded-none docs-side:border-0 docs-side:bg-transparent docs-side:shadow-none docs-side:backdrop-filter-none`}
        />
      )}
    >
      <search data-docs-search>
        <SearchField
          name="docs-query"
          placeholder="Search docs"
          aria-label="Search docs"
          enterkeyhint="go"
          shortcut="k"
        />
      </search>
      <ScrollArea corners="bottom" class="flex-1">
        <div
          data-docs-list
          class="grid min-h-0 flex-1 content-start gap-1 overflow-y-auto overscroll-contain px-3 pb-3 docs-side:overscroll-auto docs-side:pt-1.5 docs-side:pr-(--rim) docs-side:pl-(--bleed)"
        >
          <ul data-group class="mt-2.5 grid">
            <li data-terms={termsOf(DOCS_HOME.title, DOCS_HOME.title, DOCS_HOME.toc)}>
              <RowLink
                href={DOCS_PATH}
                data-docs-link
                aria-current={path === DOCS_PATH ? 'page' : undefined}
                class="h-auto py-1 font-medium"
              >
                {escapeHtml(DOCS_HOME.title)}
              </RowLink>
            </li>
          </ul>
          {DOCS.map((group) => (
            <section data-group class="grid gap-0.5">
              <p class="mt-2.5 mb-0.5 flex items-center gap-1.5 px-2.5 text-2xs font-bold tracking-caps text-muted-foreground uppercase">
                <DocGroupIcon group={group.slug} class="size-3.25 flex-none" />
                <span safe>{group.title}</span>
              </p>
              <ul class="grid">
                {group.pages.map((page) => (
                  <li data-terms={termsOf(page.title, page.label, page.toc)}>
                    <RowLink
                      href={page.path}
                      data-docs-link
                      aria-current={page.path === path ? 'page' : undefined}
                      class="h-auto py-1 font-medium"
                    >
                      {escapeHtml(page.label)}
                    </RowLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Empty data-none hidden>
            No page matches <EmptyFace />
          </Empty>
        </div>
      </ScrollArea>
    </Popover>
  )
}

function TocList({ toc }: { toc: Heading[] }) {
  return (
    <ol data-toc class="grid">
      {toc.map((heading) => (
        <li>
          <a href={`#${heading.id}`} safe>
            {heading.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

function TocName() {
  return (
    <>
      <span aria-hidden="true">TOC</span>
      <span class="sr-only">Table of contents</span>
    </>
  )
}

function DocsToc({ toc }: { toc: Heading[] }) {
  return (
    <aside
      data-docs-toc
      aria-labelledby="docs-toc"
      class="sticky top-(--header) hidden max-h-[min(100dvh_-_var(--header),var(--docs-room,100dvh))] flex-col pt-4 pl-3 docs-toc:flex"
    >
      <ScrollArea class="flex-1">
        <div class="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto scrollbar-gutter-stable pt-3 pl-3">
          <p
            id="docs-toc"
            class="flex items-center gap-1.5 text-2xs font-bold tracking-caps text-muted-foreground uppercase"
          >
            <Icon node={TableOfContents} class="size-3.25 flex-none" />
            <TocName />
          </p>
          <TocList toc={toc} />
        </div>
      </ScrollArea>
    </aside>
  )
}

export function TocDetails({ toc }: { toc: Heading[] }) {
  return toc.length === 0 ? null : (
    <Collapsible class="group/toc rounded-lg border border-border bg-muted/65 docs-toc:hidden">
      <CollapsibleTrigger class="flex items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-soft-foreground">
        <span class="flex items-center gap-1.5">
          <Icon node={TableOfContents} class="size-4 flex-none" />
          <TocName />
        </span>
        <Icon node={ChevronDown} class="size-4 transition-transform group-data-open/toc:rotate-180" />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div class="px-4 pb-3">
          <TocList toc={toc} />
        </div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

export function DocsNotice({ path }: { path: string }) {
  return (
    <aside
      aria-labelledby="docs-notice"
      class="flex items-start gap-3 rounded-xl border border-primary/35 bg-accent px-5 py-4"
    >
      <Icon node={Info} class="mt-0.75 size-5 flex-none text-primary" />
      <div class="grid max-w-[72ch] gap-1">
        <p id="docs-notice" class="font-display text-display-sm font-black text-balance">
          Thanks for your interest in ttheme!
        </p>
        <div class="text-base text-pretty text-foreground">
          <p>
            These docs <strong class="font-semibold">haven't been properly reviewed yet</strong>, so some of them may be
            hard to follow.
          </p>
          <p>
            I know much of the writing is still <strong class="font-semibold">AI slop</strong>, and I'm doing my best to
            make it a good read.
          </p>
          <p>
            If you'd like to help with the docs, <strong class="font-semibold">you're always welcome!</strong>
          </p>
        </div>
        <p class="mt-1 text-base">
          <a
            href={`${REPOSITORY}/issues/new?template=3-docs-issue.yml&page=${encodeURIComponent(`${ORIGIN}${path}`)}`}
            target="_blank"
            rel="noopener"
            class="rounded-sm font-semibold whitespace-nowrap text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            Help with the Docs
            <NewTab class="ml-1 inline-block size-3.5 align-middle" />
          </a>
        </p>
      </div>
    </aside>
  )
}

function Step({ link, rel }: { link: DocLink; rel: 'prev' | 'next' }) {
  return (
    <a
      href={link.path}
      rel={rel}
      data-rel={rel}
      class="group/step flex items-center gap-3 rounded-sm py-1 transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring data-[rel=next]:col-start-2 data-[rel=next]:justify-end data-[rel=next]:text-right"
    >
      {rel === 'prev' ? (
        <Icon
          node={ChevronLeft}
          class="size-4.5 flex-none text-muted-foreground transition-[translate] duration-200 motion-safe:group-hover/step:-translate-x-0.5"
        />
      ) : null}
      <span class="grid min-w-0 gap-0.5">
        <span class="text-2xs font-bold tracking-caps text-muted-foreground uppercase">
          {rel === 'prev' ? 'previous' : 'next'}
        </span>
        <span class="font-display text-display-sm font-black [overflow-wrap:anywhere]" safe>
          {link.title}
        </span>
      </span>
      {rel === 'next' ? (
        <Icon
          node={ChevronRight}
          class="size-4.5 flex-none text-muted-foreground transition-[translate] duration-200 motion-safe:group-hover/step:translate-x-0.5"
        />
      ) : null}
    </a>
  )
}

export function DocsFrame({
  facts,
  path,
  toc,
  prev,
  next,
  source,
  made,
  children,
}: PropsWithChildren<{
  facts: Facts
  path: string
  toc: Heading[]
  prev?: DocLink
  next?: DocLink
  source?: string
  made?: boolean
}>) {
  return (
    <div class="flex min-h-dvh flex-col">
      <SiteHeader current={DOCS_PATH} facts={facts} wide />
      <div data-docs class="mx-auto flex w-[min(1600px,calc(100%-40px))] flex-1 flex-col">
        <docs-page class="grid flex-1 grid-cols-[minmax(0,1fr)] content-start items-start gap-3 pt-5 docs-side:content-stretch docs-side:pt-0 docs-side:gap-0 docs-side:grid-cols-[var(--rail)_minmax(0,1fr)] docs-toc:grid-cols-[var(--rail)_minmax(0,1fr)_14.25rem] docs-wide:grid-cols-[var(--rail)_minmax(0,1fr)_15.25rem]">
          <PopoverTrigger
            popover="docs-menu"
            dialog={false}
            render={(props) => (
              <Button {...props} variant="outline" size="sm" class="justify-self-start docs-side:hidden">
                <Icon node={Menu} />
                Pages
              </Button>
            )}
          />
          <DocsNav path={path} />
          <main
            id="content"
            class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6 pb-16 docs-side:self-stretch docs-side:hairline-left docs-side:pt-7 docs-side:pl-[calc(var(--main-inset)+1px)] docs-toc:hairline-right docs-toc:pr-[calc(var(--main-inset)+1px)]"
          >
            <DocsNotice path={path} />
            {children}
            <footer class="grid gap-4 pt-6">
              {prev || next ? (
                <nav aria-label="pages" class="grid grid-cols-2 gap-6 border-t pt-4">
                  {prev ? <Step link={prev} rel="prev" /> : null}
                  {next ? <Step link={next} rel="next" /> : null}
                </nav>
              ) : null}
              {source ? (
                <p class="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                  {made ? (
                    <span>
                      Made from{' '}
                      <code translate="no" class="font-mono" safe>
                        {source}
                      </code>
                    </span>
                  ) : null}
                  <a
                    href={`${REPOSITORY}/${made ? 'blob' : 'edit'}/main/${source}`}
                    target="_blank"
                    rel="noopener"
                    class="ml-auto inline-flex items-center gap-1.5 font-medium text-soft-foreground transition-colors hover:text-foreground"
                  >
                    <BrandIcon icon={siGithub} class="size-3" />
                    {made ? 'View the Source on GitHub' : 'Edit This Page on GitHub'}
                  </a>
                </p>
              ) : null}
            </footer>
          </main>
          {toc.length > 0 ? <DocsToc toc={toc} /> : null}
        </docs-page>
        <div class="pointer-events-none sticky bottom-5 z-1 -mt-12 mb-5 h-7">
          <LinkButton
            href="#top"
            variant="glass"
            size="icon-lg"
            aria-label="Back to Top"
            data-to-top
            hidden
            class="pointer-events-auto absolute right-0 bottom-0 shadow-md"
          >
            <Icon node={ArrowUp} class="size-5" />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute top-1/2 right-full mr-2.5 -translate-y-1/2 translate-x-1 rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground opacity-0 shadow-md transition-[opacity,translate] duration-150 group-hover/button:translate-x-0 group-hover/button:opacity-100 group-focus-visible/button:translate-x-0 group-focus-visible/button:opacity-100"
            >
              Back to Top
            </span>
          </LinkButton>
        </div>
      </div>
      <SiteFooter facts={facts} />
    </div>
  )
}
