import { escapeHtml } from '@kitajs/html'
import type { Facts } from '@/lib/facts'
import { DISCORD_URL, GRAVATAR_URL, NPM_URL, REPO, REPO_URL, X_URL } from '@/lib/gallery'
import { siteMeta } from '@/lib/titles'
import pkg from '../../package.json' with { type: 'json' }
import { SHARE_URL } from '../../src/core/draft.ts'
import { revision } from './embed.ts' with { type: 'macro' }

export const ORIGIN = new URL(SHARE_URL).origin

export const CARD_REV = `${pkg.version}-${revision('./card.ts', './shot-card.ts', './embed.ts')}`

const [OWNER] = REPO.split('/') as [string]

export const LLMS_PATH = '/llms.txt'

export const AGENT_SEARCH_PATH = '/.well-known/search'

export const AGENT_SEARCH = [
  [
    'instructions',
    "Search ttheme's docs, palettes, works and marketplaces with keywords or a question in English, instead of crawling pages. Results are Markdown.",
  ],
  ['endpoint', `${ORIGIN}${AGENT_SEARCH_PATH}?q={query}`],
  ['method', 'GET'],
  ['documentation', `${ORIGIN}${AGENT_SEARCH_PATH}`],
] as const

export const ROBOTS = [
  'User-agent: *',
  'Allow: /',
  '',
  `# The docs as Markdown: ${ORIGIN}${LLMS_PATH}`,
  `# Search the site: ${ORIGIN}${AGENT_SEARCH_PATH}`,
  `Sitemap: ${ORIGIN}/sitemap.xml`,
  '',
].join('\n')

export function markdownPath(path: string): string {
  return path === '/' ? '/index.md' : `${path}.md`
}

const LLMS_LINK = `<${ORIGIN}${LLMS_PATH}>; rel="describedby"; type="text/plain"`

export function pageLinks(path: string): string {
  return `<${ORIGIN}${markdownPath(path)}>; rel="alternate"; type="text/markdown", ${LLMS_LINK}`
}

export function copyLinks(path: string): string {
  return `<${ORIGIN}${path}>; rel="canonical", ${LLMS_LINK}`
}

export function sitemapXml(paths: string[], changedAt: (path: string) => string | null): string {
  const urls = paths.map((path) => {
    const changed = changedAt(path)

    return `<url><loc>${escapeHtml(`${ORIGIN}${path}`)}</loc>${changed ? `<lastmod>${changed}</lastmod>` : ''}</url>`
  })

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

export function siteGraph({ version }: Facts) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, name: 'ttheme', url: `${ORIGIN}/`, inLanguage: 'en' },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${ORIGIN}/#code`,
        name: 'ttheme',
        url: `${ORIGIN}/`,
        description: siteMeta().description,
        codeRepository: REPO_URL,
        programmingLanguage: ['TypeScript', 'Zsh'],
        runtimePlatform: 'Node.js, zsh',
        license: 'https://opensource.org/licenses/MIT',
        version,
        author: { '@type': 'Organization', name: OWNER, url: `https://github.com/${OWNER}` },
        sameAs: [NPM_URL, X_URL, DISCORD_URL, GRAVATAR_URL],
      },
    ],
  }
}

export function crumbs(trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: `${ORIGIN}${path}`,
    })),
  }
}

export function article(
  { title, description, path }: { title: string; description: string; path: string },
  changed: string | null,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    description,
    url: `${ORIGIN}${path}`,
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, name: 'ttheme', url: `${ORIGIN}/` },
    ...(changed ? { dateModified: changed } : {}),
  }
}
