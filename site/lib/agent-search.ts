import { Marked, type Tokens } from 'marked'
import type { Copy } from '@/lib/copies'
import type { Heading } from '@/lib/markdown'
import type { Match, Passage } from '@/lib/passages'
import { AGENT_SEARCH_PATH, LLMS_PATH, ORIGIN } from '@/lib/seo'

const DRAWN = new Set(['screen', 'pins'])

const MOST_SHOWN = 2400

const MARKDOWN = new Marked({ gfm: true, async: false })

const WHOLE_PAGE = 'Each source is a page: add `.md` to its address, before any `#`, for all of it in Markdown.'

const ENDPOINT = `${ORIGIN}${AGENT_SEARCH_PATH}`

interface Section {
  text: string
  rows: { name: string; text: string; words: string }[]
}

function rowsOf({ raw, rows }: Tokens.Table): Section['rows'] {
  const [head = '', rule = '', ...lines] = raw.trim().split('\n')

  return rows.map(([first], at) => {
    const line = lines[at] ?? ''

    return { name: first?.text ?? '', text: [head, rule, line].join('\n'), words: line }
  })
}

function sectionsOf(text: string): Section[] {
  const sections: Section[] = []
  let section: Section = { text: '', rows: [] }

  for (const token of MARKDOWN.lexer(text)) {
    if (token.type === 'heading' && token.depth === 1) continue

    if (token.type === 'heading' && token.depth < 4) {
      sections.push(section)
      section = { text: '', rows: [] }
    } else if (token.type !== 'code' || !DRAWN.has(token.lang?.split(/\s+/)[0] ?? '')) {
      section.text += token.raw

      if (token.type === 'table') section.rows.push(...rowsOf(token as Tokens.Table))
    }
  }

  return [...sections, section].map(({ text: held, rows }) => ({ text: held.trim().replace(/\n{3,}/g, '\n\n'), rows }))
}

function sectionPassages(url: string, title: string, section: string | null, { text, rows }: Section): Passage[] {
  const whole = { url, title, section, names: [title, section ?? ''].join('\n'), text, words: text }

  return text
    ? [whole, ...rows.map((row) => ({ url, title, section, names: row.name, text: row.text, words: row.words }))]
    : []
}

function passagesIn({ path, title, names, text, words, toc }: Copy): Passage[] {
  const url = `${ORIGIN}${path}`

  if (toc.length === 0) {
    const whole = text.replace(/^# .*\n+/, '').trim()

    return [{ url, title, section: null, names: [title, names].join('\n'), text: whole, words: words ?? whole }]
  }

  const [lead, ...sections] = sectionsOf(text)

  if (!lead || sections.length !== toc.length)
    throw new Error(`the copy of ${path} has ${sections.length} headings and its page ${toc.length}`)

  return [
    ...sectionPassages(url, title, null, lead),
    ...sections.flatMap((section, at) => {
      const { id, text: heading } = toc[at] as Heading

      return sectionPassages(`${url}#${id}`, title, heading, section)
    }),
  ]
}

export function passagesOf(copies: readonly Copy[]): Passage[] {
  return copies.flatMap(passagesIn)
}

function cut(text: string): string {
  if (text.length <= MOST_SHOWN) return text
  const end = text.lastIndexOf('\n', MOST_SHOWN)

  return `${text.slice(0, end > 0 ? end : MOST_SHOWN)}\n\n…`
}

function matchText({ passage: { url, title, section, text }, score }: Match): string {
  return [
    `## ${url} (score: ${score.toFixed(3)})`,
    [`# ${title}`, ...(section ? [`Section: ${section}`] : [])].join('\n'),
    cut(text),
  ].join('\n\n')
}

export function resultsText(matches: readonly Match[]): string {
  const found =
    matches.length > 0
      ? [WHOLE_PAGE, matches.map(matchText).join('\n\n---\n\n')]
      : [
          'No results found.',
          `The site is in English: ask with English keywords, or with the name of a work or a character. Every docs page is listed at ${ORIGIN}${LLMS_PATH}.`,
        ]

  return `${['# Search results', ...found].join('\n\n')}\n`
}

export function usageText(): string {
  return `${[
    '# Search ttheme',
    `\`${ENDPOINT}\` searches the docs, palettes, works and marketplaces of ${new URL(ORIGIN).host}. Ask with keywords or a question in English, and get the passages that match as Markdown, not a written answer.`,
    '## Usage',
    `\`\`\`sh\ncurl '${ENDPOINT}?q=pin+a+palette+to+a+folder'\n\`\`\``,
    'URL-encode `q`. Each match is a `## <source> (score: <0 to 1>)` section, the best first and ten at most, or the answer is `No results found.`',
    '## Notes',
    [
      '- `QUERY` with a plain text body, or a JSON body of `{"q": "..."}`, asks the same.',
      '- A work and a character are found by their name in English or in their own language.',
      `- ${WHOLE_PAGE} \`Accept: text/markdown\` asks a page for the same.`,
      `- Every docs page is listed at ${ORIGIN}${LLMS_PATH}.`,
    ].join('\n'),
  ].join('\n\n')}\n`
}
