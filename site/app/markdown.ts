import { prefersMarkdown } from '@/lib/accept'
import { passagesOf, resultsText, usageText } from '@/lib/agent-search'
import { FIXED, RETRY } from '@/lib/caching'
import { changedAt } from '@/lib/changed'
import { type Copy, copyText } from '@/lib/copies'
import { indexOf, matchesFor, type PassageIndex } from '@/lib/passages'
import { AGENT_SEARCH_PATH, copyLinks, LLMS_PATH, markdownPath, ORIGIN } from '@/lib/seo'
import { textAt } from '../../src/core/record.ts'

const FORM = 'application/x-www-form-urlencoded'

const QUERY_TYPES = `text/plain, application/json, ${FORM}`

export interface MarkdownCopies {
  answer(request: Request): Response | undefined
  orLost(request: Request, response: Response): Response
  textOf(path: string): string
  search(asked: string): Response
  query(request: Request): Promise<Response>
}

function markdown(body: string, headers: Record<string, string>, status = 200): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/markdown; charset=utf-8', ...headers } })
}

function lost(): Response {
  return markdown(
    `# No such page\n\nNothing lives at this address. Search the site at ${ORIGIN}${AGENT_SEARCH_PATH}?q={query}, or find every docs page at ${ORIGIN}${LLMS_PATH}.\n`,
    { 'cache-control': RETRY, vary: 'Accept' },
    404,
  )
}

export function refused(reason: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(`${reason}\n`, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })
}

function decoded(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function pageAt(pathname: string): string {
  const path = decoded(pathname.replace(/\/$/, '') || '/')

  if (path === markdownPath('/')) return '/'

  return path.endsWith('.md') ? path.slice(0, -'.md'.length) : path
}

function askedIn(json: string): string | undefined {
  try {
    return textAt(JSON.parse(json), 'q')
  } catch {
    return undefined
  }
}

export function markdownCopies(load: () => Copy[]): MarkdownCopies {
  let held: ReadonlyMap<string, Copy> | undefined
  let index: PassageIndex | undefined

  const copies = () => (held ??= new Map(load().map((copy) => [decoded(copy.path), copy])))

  const search = (asked: string) => {
    const query = asked.trim()
    index ??= indexOf(passagesOf([...copies().values()]))

    return markdown(query ? resultsText(matchesFor(index, query)) : usageText(), {
      'cache-control': FIXED,
      'accept-query': QUERY_TYPES,
      'x-robots-tag': 'noindex',
    })
  }

  return {
    answer(request) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return undefined
      const { pathname } = new URL(request.url)
      const named = pathname.endsWith('.md')

      if (!named && !prefersMarkdown(request.headers.get('accept'))) return undefined
      const copy = copies().get(pageAt(pathname))

      if (!copy) return named ? lost() : undefined

      return markdown(copyText(copy, changedAt(copy.path)), {
        'cache-control': FIXED,
        vary: 'Accept',
        link: copyLinks(copy.path),
      })
    },

    orLost(request, response) {
      return response.status === 404 && prefersMarkdown(request.headers.get('accept')) ? lost() : response
    },

    textOf(path) {
      const copy = copies().get(path)

      if (!copy) throw new Error(`${path} has no Markdown copy`)

      return copyText(copy, changedAt(path))
    },

    search,

    async query(request) {
      const type = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
      const body = await request.text()

      if (type === 'application/json') {
        const asked = askedIn(body)

        return asked === undefined ? refused('A JSON body is an object with a string "q".', 400) : search(asked)
      }

      if (type === FORM) return search(new URLSearchParams(body).get('q') ?? body)

      return !type || type === 'text/plain'
        ? search(body)
        : refused(`A QUERY body is one of ${QUERY_TYPES}.`, 415, { 'accept-query': QUERY_TYPES })
    },
  }
}
