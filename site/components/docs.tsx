import { escapeHtml } from '@kitajs/html'
import { Copy, Link } from 'lucide'
import { ScrollArea } from '@/components/ui/scroll-area'
import { type Command, COMMANDS, sectionId, sectionTitle } from '@/lib/commands'
import { type DocPage, DOCS_HOME, guideOf } from '@/lib/docs'
import type { Facts } from '@/lib/facts'
import { renderInline } from '@/lib/markdown'
import { markdownPath, ORIGIN } from '@/lib/seo'
import { SETTING_GROUPS } from '@/lib/settings'
import { CopyButton } from './copy-button'
import { DocGroupIcon } from './doc-group-icon'
import { DocsFrame, TocDetails } from './docs-frame'
import { HeadingAnchor } from './heading-anchor'
import { PageHead } from './page-head'
import { SupportTables } from './support-table'

const ARGUMENT = /(<[^>]+>|\[[^\]]+\])/

function sectionsOf(page: DocPage): DocPage['toc'] {
  return page.toc.filter((heading) => heading.depth === 2)
}

function TakeAway({ path, markdown }: { path: string; markdown: string }) {
  return (
    <div data-take-away class="flex flex-wrap gap-x-5">
      <CopyButton look="plain" text={markdown} icon={Copy}>
        Copy Page as Markdown
      </CopyButton>
      <CopyButton look="plain" text={`${ORIGIN}${markdownPath(path)}`} icon={Link}>
        <span>
          Copy Link as <span translate="no">.md</span>
        </span>
      </CopyButton>
    </div>
  )
}

function Head({ page, markdown }: { page: DocPage; markdown: string }) {
  return (
    <PageHead
      trail={[{ label: page.group.title, safeIcon: <DocGroupIcon group={page.group.slug} class="size-3.5" /> }]}
      title={page.title}
      safeLede={page.safeLede}
    >
      <TakeAway path={page.path} markdown={markdown} />
      <TocDetails toc={sectionsOf(page)} />
    </PageHead>
  )
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl data-rows>
      {rows.map(([term, about]) => {
        const safeAbout = renderInline(about)

        return (
          <div>
            <dt>
              <code translate="no" safe>
                {term}
              </code>
            </dt>
            <dd>{safeAbout}</dd>
          </div>
        )
      })}
    </dl>
  )
}

function Usage({ text }: { text: string }) {
  const [verb = '', ...parts] = text.split(ARGUMENT)
  const space = verb.indexOf(' ')

  return (
    <code>
      <span data-t="cmd" safe>
        {verb.slice(0, space)}
      </span>
      {escapeHtml(verb.slice(space))}
      {parts.map((part, at) =>
        at % 2 === 0 ? (
          <span data-t="arg" safe>
            {part}
          </span>
        ) : (
          escapeHtml(part)
        ),
      )}
    </code>
  )
}

function CommandEntry({ command }: { command: Command }) {
  const safeAbout = renderInline(command.about)
  const guide = guideOf(command.name)

  return (
    <section data-entry>
      <h3 id={command.name}>
        <HeadingAnchor id={command.name}>
          <code translate="no" safe>
            {command.name}
          </code>
        </HeadingAnchor>
      </h3>
      <ScrollArea axis="x">
        <pre data-slot="usage" tabindex="0" translate="no">
          <Usage text={command.usage} />
        </pre>
      </ScrollArea>
      <p>{safeAbout}</p>
      {command.actions.length > 0 ? <Rows rows={command.actions} /> : null}
      {command.flags.length > 0 ? <Rows rows={command.flags} /> : null}
      {command.notes.map((note) => {
        const safeNote = renderInline(note)

        return <p>{safeNote}</p>
      })}
      {command.exits ? <Rows rows={COMMANDS.exits} /> : null}
      {guide ? (
        <p data-guide>
          guide:{' '}
          <a href={guide.path} safe>
            {guide.title}
          </a>
        </p>
      ) : null}
    </section>
  )
}

function CommandsBody() {
  return (
    <>
      {COMMANDS.sections.map((section) => (
        <section>
          <h2 id={sectionId(section)}>
            <HeadingAnchor id={sectionId(section)}>
              <span safe>{sectionTitle(section)}</span>
            </HeadingAnchor>
          </h2>
          {section.commands.map((command) => (
            <CommandEntry command={command} />
          ))}
        </section>
      ))}
    </>
  )
}

function SettingsBody() {
  return (
    <>
      {SETTING_GROUPS.map((group) => (
        <section>
          <h2 id={group.id}>
            <HeadingAnchor id={group.id}>
              <span safe>{group.title}</span>
            </HeadingAnchor>
          </h2>
          {group.settings.map((setting) => (
            <section data-entry="setting">
              <h3 id={setting.id}>
                <HeadingAnchor id={setting.id}>
                  <code translate="no" safe>
                    {setting.name}
                  </code>
                </HeadingAnchor>
              </h3>
              <p data-default>
                default{' '}
                <code translate="no" safe>
                  {setting.fallback}
                </code>
              </p>
              <p safe>{setting.about}</p>
            </section>
          ))}
        </section>
      ))}
    </>
  )
}

export function DocsPage({
  page,
  markdown,
  facts,
  icons,
}: {
  page: DocPage
  markdown: string
  facts: Facts
  icons: Readonly<Record<string, string>>
}) {
  const { safeBody } = page

  return (
    <DocsFrame
      facts={facts}
      path={page.path}
      toc={sectionsOf(page)}
      prev={page.prev}
      next={page.next}
      source={page.source}
      made={page.made !== undefined}
    >
      <Head page={page} markdown={markdown} />
      <div data-doc-body>
        {safeBody}
        {page.made === 'commands' ? <CommandsBody /> : null}
        {page.made === 'settings' ? <SettingsBody /> : null}
        {page.made === 'terminals' ? <SupportTables icons={icons} /> : null}
      </div>
    </DocsFrame>
  )
}

export function DocsIndex({ markdown, facts }: { markdown: string; facts: Facts }) {
  const home = DOCS_HOME
  const { safeBody } = home
  const toc = home.toc.filter((heading) => heading.depth === 2)

  return (
    <DocsFrame facts={facts} path={home.path} toc={toc} next={home.next} source={home.file}>
      <PageHead title={home.title} safeLede={home.safeLede}>
        <TakeAway path={home.path} markdown={markdown} />
        <TocDetails toc={toc} />
      </PageHead>
      <div data-doc-body>{safeBody}</div>
    </DocsFrame>
  )
}
