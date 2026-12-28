import { COMMANDS, sectionTitle } from '@/lib/commands'
import { DOC_PAGES, type DocPage, DOCS, DOCS_HOME, DOCS_PATH, guideOf, type Made, sourceOf } from '@/lib/docs'
import { BROWSE_PATH, MARKETPLACES_PATH, NPM_URL, palettesPath, REPO_URL } from '@/lib/gallery'
import { AGENT_SEARCH_PATH, markdownPath, ORIGIN } from '@/lib/seo'
import { SETTING_GROUPS } from '@/lib/settings'
import { supportText } from '@/lib/support'
import { BUILTIN } from '@/lib/themes'
import { browseMeta, builderMeta, marketplacesMeta, siteMeta } from '@/lib/titles'
import pkg from '../../package.json' with { type: 'json' }

export const LLMS_FULL_PATH = '/llms-full.txt'

export function twin(target: string): string {
  if (!target.startsWith('/')) return target
  const [path = '', anchor] = target.split('#')

  return `${ORIGIN}${markdownPath(path)}${anchor ? `#${anchor}` : ''}`
}

function rows(entries: [string, string][]): string {
  return entries.map(([term, about]) => `- \`${term}\`: ${about}`).join('\n')
}

function commandsText(): string[] {
  return COMMANDS.sections.flatMap((section) => [
    `## ${sectionTitle(section)}`,
    ...section.commands.flatMap((command) => {
      const guide = guideOf(command.name)

      return [
        `### \`${command.name}\``,
        `\`\`\`\n${command.usage}\n\`\`\``,
        command.about,
        ...(command.actions.length > 0 ? [rows(command.actions)] : []),
        ...(command.flags.length > 0 ? [rows(command.flags)] : []),
        ...command.notes,
        ...(command.exits ? [rows(COMMANDS.exits)] : []),
        ...(guide ? [`Guide: [${guide.title}](${twin(guide.path)})`] : []),
      ]
    }),
  ])
}

function settingsText(): string[] {
  return SETTING_GROUPS.flatMap((group) => [
    `## ${group.title}`,
    ...group.settings.flatMap((setting) => [
      `### \`${setting.name}\``,
      `Default: \`${setting.fallback}\``,
      setting.about,
    ]),
  ])
}

const MADE: Record<Made, () => string[]> = { commands: commandsText, settings: settingsText, terminals: supportText }

export function pageMarkdown(page: DocPage): string {
  return `${[sourceOf(page, twin).trim(), ...(page.made ? MADE[page.made]() : [])].join('\n\n')}\n`
}

export function homeMarkdown(): string {
  return `${sourceOf(DOCS_HOME, twin).trim()}\n`
}

export function llmsText(): string {
  const init = `${pkg.name}@latest init`

  return `${[
    `# ${pkg.name}`,
    `> ${pkg.description}`,
    [
      siteMeta().description,
      `Set it up with \`npx ${init}\` or \`bunx ${init}\`. It needs Node.js \`${pkg.engines.node}\` and zsh.`,
      `Search the docs, palettes, works and marketplaces at \`${ORIGIN}${AGENT_SEARCH_PATH}?q={query}\`, with keywords or a question, and get Markdown back.`,
      `Add the skill that has a coding agent make a character's palette with \`npx skills add ${new URL(ORIGIN).host}\`.`,
      'Each `.md` link below is the Markdown copy of a page: drop the `.md` for the page itself.',
    ].join('\n'),
    ['## Docs', `- [${DOCS_HOME.title}](${twin(DOCS_PATH)}): ${DOCS_HOME.description}`].join('\n'),
    ...DOCS.map((group) =>
      [
        `## ${group.title}`,
        ...group.pages.map((page) => `- [${page.title}](${twin(page.path)}): ${page.description}`),
      ].join('\n'),
    ),
    [
      '## Optional',
      `- [All Docs in One File](${ORIGIN}${LLMS_FULL_PATH}): every docs page above, one after another`,
      `- [Every Page](${ORIGIN}/sitemap.xml): the sitemap, where each page has a copy at its address with \`.md\` added`,
      `- [Browse Works](${twin(BROWSE_PATH)}): ${browseMeta().description}`,
      `- [Browse Marketplaces](${twin(MARKETPLACES_PATH)}): ${marketplacesMeta().description}`,
      `- [Built-in Palettes as JSON](${ORIGIN}${palettesPath(BUILTIN)}): every built-in palette with its work, its character, its twenty colors and how it does on the contrast checks`,
      `- [Builder](${twin('/builder')}): ${builderMeta().description}`,
      `- [Source](${REPO_URL}): the repository`,
      `- [Changelog](${REPO_URL}/blob/main/CHANGELOG.md): what each release changed`,
      `- [npm](${NPM_URL}): the package`,
    ].join('\n'),
  ].join('\n\n')}\n`
}

export function llmsFullText(): string {
  const pages = [
    { path: DOCS_PATH, text: homeMarkdown() },
    ...DOC_PAGES.map((page) => ({ path: page.path, text: pageMarkdown(page) })),
  ]

  return `${pages
    .map(({ path, text }) => text.trim().replace(/^# .*/, (title) => `${title}\n\nSource: ${ORIGIN}${path}`))
    .join('\n\n---\n\n')}\n`
}
