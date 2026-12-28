import { Elysia, NotFound } from 'elysia'
import assets from '@/assets.json' with { type: 'json' }
import { BrowseMarketplaces, BrowseWorks } from '@/components/browse'
import { BuilderPage } from '@/components/builder-page'
import { Credits } from '@/components/credits'
import { DocsIndex, DocsPage } from '@/components/docs'
import { Home } from '@/components/home'
import { Missing } from '@/components/missing'
import { WorkOpening } from '@/components/work-opening'
import { FoundView, HERO_SIZES, WorkView } from '@/components/work-page'
import { MarketplaceWorkspace } from '@/components/workspace'
import listed from '@/contributors.json' with { type: 'json' }
import { CREDITS_PATH } from '@/lib/art'
import { RESTORE_SCRIPT } from '@/lib/builder'
import { builderData, starts } from '@/lib/builder-page'
import { fallback, gate, themes } from '@/lib/builtin'
import { FIXED, RETRY } from '@/lib/caching'
import { cardAlt, cardPng } from '@/lib/card'
import { CATEGORIES, categoriesFrom, categoryPath } from '@/lib/categories'
import { changedAt } from '@/lib/changed'
import { copiesOf } from '@/lib/copies'
import { creditsOf } from '@/lib/credits'
import { DOC_PAGES, docAt, DOCS_PATH, menuDocs } from '@/lib/docs'
import type { Facts, Repo } from '@/lib/facts'
import {
  ASKED_SCRIPT,
  BROWSE_PATH,
  marketplacePath,
  MARKETPLACES_PATH,
  palettePath,
  palettesPath,
  REPO_URL,
  shelvesOf,
} from '@/lib/gallery'
import { artFor, placesFoundFor } from '@/lib/key-art'
import { castOf, stickerSet, stickerSizes } from '@/lib/lead-cast'
import type { Lineage, Upper } from '@/lib/lineage'
import { LLMS_FULL_PATH, llmsFullText, llmsText } from '@/lib/llms'
import { castNamed, foundPage, lookUp, prime } from '@/lib/lookup'
import { marketplaces } from '@/lib/marketplaces'
import { menuCovers, menuPlaces, menuWork, releaseUrl } from '@/lib/menu'
import { CAST_FILE, type CastAnswer, MOST_ASKED, NAMES_PATH, type NamesAnswer } from '@/lib/names'
import { SEARCH_PATH, type SearchIndex } from '@/lib/search'
import { avatarFor, dotsOf, frameOf, searchPalettes } from '@/lib/search-data'
import { AGENT_SEARCH_PATH, article, crumbs, LLMS_PATH, ROBOTS, siteGraph, sitemapXml } from '@/lib/seo'
import { readShared, type Shared } from '@/lib/share'
import { shotCard } from '@/lib/shot-card'
import { skill, SKILL_ARCHIVE_PATH, SKILLS_PATH, skillsIndex } from '@/lib/skill'
import { faviconIco, touchIconPng } from '@/lib/tab-icon'
import type { Credited } from '@/lib/thanks'
import { BUILTIN, type Marketplace, type Theme } from '@/lib/themes'
import {
  browseCategoryMeta,
  browseMeta,
  builderMeta,
  creditsMeta,
  docMeta,
  docsMeta,
  foundMeta,
  marketplaceMeta,
  marketplacesMeta,
  openingMeta,
  paletteMeta,
  sharedMeta,
  siteMeta,
  workMeta,
} from '@/lib/titles'
import { TOUR_PATH } from '@/lib/tour'
import { TOUR_DATA } from '@/lib/tour-frames'
import { LEAD_ENTRY_SCRIPT, leadScript } from '@/lib/wear'
import { workPages } from '@/lib/work-page'
import { ansiStyle, byWork, leadsOf, WORK_PATH, workEntries, workPath } from '@/lib/works'
import repo from '@/repo.json' with { type: 'json' }
import pkg from '../../package.json' with { type: 'json' }
import { type Page, page } from './document'
import { markdownCopies, refused } from './markdown'

const CONTRIBUTORS: readonly Credited[] = listed

const known = {
  version: pkg.version,
  repo: repo as Repo | null,
}

const DAILY = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
const WEEKLY = 'public, max-age=600, s-maxage=604800, stale-while-revalidate=604800'

const LOOKUP_MS = 8000

const SOON_MS = 100

const WHOLE = 'whole'

const STORE = 'One ttheme marketplace: its repository, its palettes and how they do on the contrast checks'

const CARD = { image: '/card.png', imageAlt: cardAlt(fallback) }

const DOCS_TRAIL = [
  { name: 'ttheme', path: '/' },
  { name: 'docs', path: DOCS_PATH },
]

function cardOf(theme: Theme) {
  return { image: `${palettePath(theme)}/card.png`, imageAlt: cardAlt(theme) }
}

function marketplaceTheme(palettes: Theme[]): Theme {
  return leadsOf(palettes)[0] ?? fallback
}

function binary(bytes: Buffer, type: string): Response {
  return new Response(bytes, { headers: { 'content-type': type, 'content-length': String(bytes.length) } })
}

function png(bytes: Buffer): Response {
  return binary(bytes, 'image/png')
}

function text(body: string, type: string): Response {
  return new Response(body, { headers: { 'content-type': `${type}; charset=utf-8` } })
}

function gone(reason: string): Response {
  return new Response(reason, { status: 404, headers: { 'cache-control': RETRY } })
}

function answer(body: NamesAnswer | CastAnswer | { error: string }, cache: string, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache },
  })
}

async function named(asked: string, signal: AbortSignal): Promise<Response> {
  const query = Array.from(asked.trim()).slice(0, MOST_ASKED).join('')

  if (!query) return answer({ error: 'no name to look up' }, RETRY, 400)

  try {
    const looked = await lookUp(query, AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_MS)]))

    return answer(looked.answer, looked.settled ? WEEKLY : RETRY)
  } catch (error) {
    process.stderr.write(`site: names: ${error instanceof Error ? error.message : String(error)}\n`)

    return answer({ error: 'the name index did not answer' }, 'no-store', 502)
  }
}

async function castFound(id: string, asked: string, signal: AbortSignal): Promise<Response> {
  const query = Array.from(asked.trim()).slice(0, MOST_ASKED).join('')

  if (!query) return answer({ error: 'no name to look up' }, RETRY, 400)

  try {
    const cast = await castNamed(id, query, AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_MS)]))

    return cast ? answer({ cast }, WEEKLY) : answer({ error: 'no such work' }, RETRY, 404)
  } catch (error) {
    process.stderr.write(`site: cast: ${error instanceof Error ? error.message : String(error)}\n`)

    return answer({ error: 'the name index did not answer' }, 'no-store', 502)
  }
}

async function primed(signal: AbortSignal): Promise<Response> {
  await prime(AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_MS)])).catch(() => undefined)

  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
}

const everyTheme = [...themes, ...marketplaces.flatMap((marketplace) => marketplace.palettes)]

const listings = shelvesOf(themes, marketplaces, known)

const works = workPages(everyTheme, listings)

const entries = workEntries(everyTheme, artFor, placesFoundFor, dotsOf)

const heldCategories = CATEGORIES.filter((category) =>
  entries.some((entry) => categoriesFrom(entry.places).includes(category.slug)),
)

const fallbackWork = entries.find((entry) => entry.id === fallback.work?.id)

const facts: Facts = {
  ...known,
  menu: {
    places: menuPlaces(entries, heldCategories),
    markets: { ids: listings.map((shelf) => shelf.id), covers: menuCovers(entries) },
    strips: leadsOf(themes).slice(0, 3).map(ansiStyle),
    inUse: fallbackWork ? menuWork(fallbackWork) : null,
    ...menuDocs(),
    release: { version: known.version, url: releaseUrl(REPO_URL, known.version) },
  },
}

const searchIndex: SearchIndex = {
  works: byWork(everyTheme).flatMap((shelf) => {
    const entry = shelf.work && entries.find((one) => one.id === shelf.work?.id)

    if (!entry) return []

    return [
      {
        id: entry.id,
        name: entry.name,
        native: entry.native,
        lang: entry.lang,
        path: entry.path,
        art: entry.art,
        frame: frameOf(entry.art),
        facets: entry.facets,
        search: entry.search,
        palettes: searchPalettes(shelf),
      },
    ]
  }),
  markets: listings.map((shelf) => ({
    id: shelf.id,
    about: shelf.about,
    text: [shelf.id, shelf.repo, shelf.about].join(' ').toLowerCase(),
  })),
}

const copies = markdownCopies(() => copiesOf({ entries, works, shelves: listings, categories: heldCategories, gate }))

type Stock = {
  marketplace: Marketplace | null
  palettes: Theme[]
}

function stockOf(id: string): Stock | undefined {
  if (id === BUILTIN) return { marketplace: null, palettes: themes }
  const marketplace = marketplaces.find((entry) => entry.id === id)

  return marketplace && { marketplace, palettes: marketplace.palettes }
}

export const PRERENDERED: string[] = [
  '/',
  BROWSE_PATH,
  ...heldCategories.map((category) => categoryPath(category.slug)),
  MARKETPLACES_PATH,
  '/builder',
  CREDITS_PATH,
  DOCS_PATH,
  ...DOC_PAGES.map((doc) => doc.path),
  marketplacePath(BUILTIN),
  ...themes.map(palettePath),
  ...marketplaces.flatMap((marketplace) => [marketplacePath(marketplace.id), ...marketplace.palettes.map(palettePath)]),
  ...[...works.keys()].map(workPath),
]

export const DATA: string[] = [
  palettesPath(BUILTIN),
  '/builder/palettes.json',
  SEARCH_PATH,
  TOUR_PATH,
  SKILLS_PATH,
  SKILL_ARCHIVE_PATH,
  ...marketplaces.map((marketplace) => palettesPath(marketplace.id)),
]

function workspace(marketplace: Marketplace | null, palettes: Theme[], theme: Theme | null): Response {
  const shown = theme ?? (leadsOf(palettes)[0] as Theme)
  const id = marketplace?.id ?? BUILTIN

  const trail = [
    { name: 'ttheme', path: '/' },
    { name: 'browse', path: BROWSE_PATH },
    { name: 'marketplaces', path: MARKETPLACES_PATH },
    { name: id, path: marketplacePath(id) },
  ]

  const head = theme
    ? {
        ...paletteMeta(theme),
        path: palettePath(theme),
        ...cardOf(theme),
        ld: [crumbs([...trail, { name: theme.name, path: palettePath(theme) }])],
      }
    : {
        ...marketplaceMeta(marketplace),
        path: marketplacePath(id),
        image: `${marketplacePath(id)}/card.png`,
        imageAlt: cardAlt(marketplaceTheme(palettes)),
        ld: [crumbs(trail)],
      }

  return page(
    { ...head, cache: FIXED },
    <MarketplaceWorkspace
      marketplace={marketplace}
      palettes={palettes}
      theme={shown}
      gate={gate}
      facts={facts}
      faceFor={avatarFor}
      heading={theme ? undefined : `${id} marketplace`}
    />,
  )
}

function noMarketplace(id: string): Response {
  return page(
    { title: 'ttheme — no such marketplace', description: STORE, status: 404, cache: RETRY },
    <Missing
      title="No such marketplace"
      text={`No repository with the ttheme-marketplace topic publishes ${id}. The list is refreshed from GitHub every hour.`}
      facts={facts}
      current={BROWSE_PATH}
      back={{ href: MARKETPLACES_PATH, label: 'Back to Every Marketplace' }}
    />,
  )
}

function noWork(): Response {
  return page(
    { title: 'ttheme — no such work', description: STORE, status: 404, cache: RETRY },
    <Missing title="No such work" text="No marketplace has a palette of this work yet." facts={facts} />,
  )
}

function workTrail({ id, name }: Upper, { above }: Lineage) {
  return [
    { name: 'ttheme', path: '/' },
    { name: 'browse', path: BROWSE_PATH },
    ...[...above, { id, name }].map((work) => ({ name: work.name, path: workPath(work.id) })),
  ]
}

function ahead(request: Request, response: Response): Response {
  if (request.headers.has('sec-purpose')) response.headers.delete('vary')

  return response
}

function opens({ headers, url }: Request): boolean {
  return headers.get('sec-fetch-dest') === 'document' && !new URL(url).searchParams.has(WHOLE)
}

async function foundWork(id: string, request: Request): Promise<Response> {
  const looking = foundPage(id)
  let looked: Awaited<typeof looking>

  const known = looking.then(
    () => true,
    () => true,
  )

  if (opens(request) && !(await Promise.race([known, Bun.sleep(SOON_MS).then(() => false)]))) {
    const path = workPath(id)

    return page(
      { ...openingMeta(), robots: 'noindex', cache: 'private, no-cache' },
      <WorkOpening facts={facts} path={path} whole={`${path}?${WHOLE}`} />,
    )
  }

  try {
    looked = await looking
  } catch (error) {
    process.stderr.write(`site: works: ${error instanceof Error ? error.message : String(error)}\n`)

    return page(
      { title: 'ttheme — something went wrong', description: 'Try again in a moment.', status: 502, cache: 'no-store' },
      <Missing
        title="Something went wrong"
        text="The name index did not answer. Try again in a moment."
        facts={facts}
        again
      />,
    )
  }

  if (!looked) return noWork()
  const { work } = looked.page
  const path = workPath(work.id)

  return page(
    {
      ...foundMeta(work, looked.page.near),
      path,
      ...CARD,
      robots: 'noindex',
      ...(work.art ? { preload: { src: work.art.src, srcset: work.art.srcset, sizes: HERO_SIZES } } : {}),
      ld: [crumbs(workTrail(work, looked.page.lineage))],
      cache: looked.settled ? WEEKLY : RETRY,
    },
    <FoundView page={looked.page} facts={facts} path={path} />,
  )
}

function noPalette(id: string, name: string): Response {
  return page(
    { title: 'ttheme — no such palette', description: STORE, status: 404, cache: RETRY },
    <Missing
      title="No such palette"
      text={`${id} has no palette named ${name}. It may have been renamed or removed.`}
      facts={facts}
      current={BROWSE_PATH}
      back={{ href: marketplacePath(id), label: 'Back to Its Marketplace' }}
    />,
  )
}

function shared(code: string, at?: string): Shared | Error {
  try {
    return readShared(code.replace(/%3a/gi, ':'), Number(at ?? 0))
  } catch (error) {
    return error as Error
  }
}

function sharedTheme(found: Shared): Theme {
  return found.palettes[0] ?? found.theme
}

function builder(found: Shared | null, head: Page): Response {
  const { data, panes } = builderData(found)

  return page(
    { ...head, module: assets.builder },
    <BuilderPage data={data} panes={panes} facts={facts} shared={found} />,
  )
}

export const site = new Elysia({ name: 'site' })
  .onError('global', NotFound, () =>
    page(
      { title: 'ttheme — no such page', description: 'Nothing lives at this address.', status: 404, cache: RETRY },
      <Missing title="No such page" text="Nothing lives at this address." facts={facts} />,
    ),
  )
  .onError('global', ({ error }) => {
    process.stderr.write(`site: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`)

    return page(
      { title: 'ttheme — something went wrong', description: 'Try again in a moment.', status: 500, cache: 'no-store' },
      <Missing title="Something went wrong" text="Try again in a moment." facts={facts} again />,
    )
  })
  .wrap(
    (handle) =>
      async (request, ...rest) =>
        ahead(request, copies.answer(request) ?? copies.orLost(request, await handle(request, ...rest))),
  )
  .macro({
    fixed: {
      afterHandle({ set }) {
        set.headers['cache-control'] = FIXED
      },
    },
  })
  .get('/', () => {
    const cast = castOf(everyTheme)
    const lead = cast[0] as Theme
    const stickers: Record<string, string> = assets.stickers

    return page(
      {
        ...siteMeta(),
        path: '/',
        ...CARD,
        ld: [siteGraph(facts)],
        cache: FIXED,
        wear: lead,
        head: `${leadScript(cast)};${LEAD_ENTRY_SCRIPT}`,
        preload: {
          src: stickers[lead.name] as string,
          srcset: stickerSet(stickers, lead.name),
          sizes: stickerSizes(lead.name),
        },
      },
      <Home cast={cast} facts={facts} terminals={assets.terminals} stickers={stickers} contributors={CONTRIBUTORS} />,
    )
  })
  .get(
    SEARCH_PATH,
    { fixed: true },
    () => new Response(JSON.stringify(searchIndex), { headers: { 'content-type': 'application/json; charset=utf-8' } }),
  )
  .get(
    TOUR_PATH,
    { fixed: true },
    () => new Response(JSON.stringify(TOUR_DATA), { headers: { 'content-type': 'application/json; charset=utf-8' } }),
  )
  .get(BROWSE_PATH, () =>
    page(
      {
        ...browseMeta(),
        path: BROWSE_PATH,
        head: ASKED_SCRIPT,
        ...CARD,
        ld: [
          crumbs([
            { name: 'ttheme', path: '/' },
            { name: 'browse', path: BROWSE_PATH },
          ]),
        ],
        cache: FIXED,
      },
      <BrowseWorks entries={entries} categories={heldCategories} shelves={listings} facts={facts} />,
    ),
  )
  .get(MARKETPLACES_PATH, () =>
    page(
      {
        ...marketplacesMeta(),
        path: MARKETPLACES_PATH,
        ...CARD,
        ld: [
          crumbs([
            { name: 'ttheme', path: '/' },
            { name: 'browse', path: BROWSE_PATH },
            { name: 'marketplaces', path: MARKETPLACES_PATH },
          ]),
        ],
        cache: FIXED,
      },
      <BrowseMarketplaces shelves={listings} works={entries.length} facts={facts} />,
    ),
  )
  .get(`${BROWSE_PATH}/:category`, ({ params }) => {
    const category = heldCategories.find((one) => one.slug === params.category)

    if (!category)
      return page(
        { title: 'ttheme — no such page', description: STORE, status: 404, cache: RETRY },
        <Missing title="No such page" text="Nothing lives at this address." facts={facts} />,
      )

    const path = categoryPath(category.slug)

    return page(
      {
        ...browseCategoryMeta(category.label),
        path,
        head: ASKED_SCRIPT,
        ...CARD,
        ld: [
          crumbs([
            { name: 'ttheme', path: '/' },
            { name: 'browse', path: BROWSE_PATH },
            { name: category.label, path },
          ]),
        ],
        cache: FIXED,
      },
      <BrowseWorks
        entries={entries}
        categories={heldCategories}
        shelves={listings}
        facts={facts}
        category={category}
      />,
    )
  })
  .get('/builder', () =>
    builder(null, {
      ...builderMeta(),
      path: '/builder',
      ...CARD,
      ld: [
        crumbs([
          { name: 'ttheme', path: '/' },
          { name: 'builder', path: '/builder' },
        ]),
      ],
      cache: FIXED,
      head: RESTORE_SCRIPT,
    }),
  )
  .get(CREDITS_PATH, () =>
    page(
      {
        ...creditsMeta(),
        path: CREDITS_PATH,
        ...CARD,
        ld: [
          crumbs([
            { name: 'ttheme', path: '/' },
            { name: 'credits', path: CREDITS_PATH },
          ]),
        ],
        cache: FIXED,
      },
      <Credits facts={facts} stickers={assets.stickers} />,
    ),
  )
  .get(DOCS_PATH, () =>
    page(
      {
        ...docsMeta(),
        path: DOCS_PATH,
        ...CARD,
        ld: [crumbs(DOCS_TRAIL)],
        cache: FIXED,
      },
      <DocsIndex markdown={copies.textOf(DOCS_PATH)} facts={facts} />,
    ),
  )
  .get(`${DOCS_PATH}/:group/:slug`, ({ params }) => {
    const doc = docAt(params.group, params.slug)

    if (!doc) throw new NotFound()

    return page(
      {
        ...docMeta(doc.title, doc.group.title, doc.description),
        path: doc.path,
        ...CARD,
        ld: [crumbs([...DOCS_TRAIL, { name: doc.title, path: doc.path }]), article(doc, changedAt(doc.path))],
        cache: FIXED,
      },
      <DocsPage page={doc} markdown={copies.textOf(doc.path)} facts={facts} icons={assets.terminals} />,
    )
  })
  .get(
    '/builder/palettes.json',
    { fixed: true },
    () => new Response(JSON.stringify(starts()), { headers: { 'content-type': 'application/json; charset=utf-8' } }),
  )
  .get('/builder/:code', ({ params, query, request }) => {
    const found = shared(params.code, query.i)

    if (found instanceof Error)
      return page(
        {
          title: 'ttheme — broken share link',
          description: 'This share link does not open a palette.',
          status: 404,
          cache: RETRY,
        },
        <Missing
          title="Broken share link"
          text={`This link does not open a palette — ${found.message}`}
          facts={facts}
        />,
      )

    const path = new URL(request.url).pathname

    return builder(found, {
      ...sharedMeta(found.palettes),
      path,
      image: `${path}/card.png`,
      imageAlt: cardAlt(sharedTheme(found)),
      robots: 'noindex',
      cache: FIXED,
    })
  })
  .group('/builder/:code', (scope) =>
    scope
      .derive(({ params, query, status }) => {
        const found = shared(params.code, query.i)

        return found instanceof Error ? status(404, gone(found.message)) : { found }
      })
      .get('/card.png', async ({ found, set }) => {
        const card = await shotCard(found)
        set.headers['cache-control'] = card.complete ? FIXED : RETRY

        return png(card.png)
      })
      .get('/credits.json', async ({ found }) => {
        const { pictures, complete } = await creditsOf(found)

        return new Response(JSON.stringify(pictures), {
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': complete ? DAILY : RETRY },
        })
      }),
  )
  .get(`${WORK_PATH}/:id`, ({ params, request }) => {
    const found = works.get(params.id)

    if (!found) return foundWork(params.id, request)
    const path = workPath(found.work.id)

    return page(
      {
        ...workMeta(
          found.work,
          found.markets.flatMap((market) => market.palettes),
          found.markets.length,
        ),
        path,
        ...cardOf(found.lead),
        ...(found.art ? { preload: { src: found.art.src, srcset: found.art.srcset, sizes: HERO_SIZES } } : {}),
        ld: [crumbs(workTrail(found.work, found.lineage))],
        cache: FIXED,
      },
      <WorkView page={found} facts={facts} path={path} />,
    )
  })
  .get(`${WORK_PATH}/:id/${CAST_FILE}`, ({ params, query, request }) =>
    castFound(params.id, String(query.q ?? ''), request.signal),
  )
  .get(NAMES_PATH, ({ query, request }) =>
    query.q === undefined ? primed(request.signal) : named(String(query.q), request.signal),
  )
  .group(`${MARKETPLACES_PATH}/:id`, (scope) =>
    scope
      .derive(({ params, status }) => stockOf(params.id) ?? status(404, noMarketplace(params.id)))
      .get('', ({ marketplace, palettes }) => workspace(marketplace, palettes, null))
      .get('/:name', ({ marketplace, palettes, params }) => {
        const theme = palettes.find((entry) => entry.name === params.name)

        return theme ? workspace(marketplace, palettes, theme) : noPalette(params.id, params.name)
      }),
  )
  .group(`${MARKETPLACES_PATH}/:id`, (scope) =>
    scope
      .derive(({ params, status }) => stockOf(params.id) ?? status(404, gone('no such marketplace')))
      .get('/card.png', { fixed: true }, async ({ palettes }) => png(await cardPng(marketplaceTheme(palettes))))
      .get('/palettes.json', { fixed: true }, ({ palettes }) => text(JSON.stringify(palettes), 'application/json'))
      .get('/:name/card.png', { fixed: true }, async ({ palettes, params }) => {
        const theme = palettes.find((entry) => entry.name === params.name)

        return theme ? png(await cardPng(theme)) : gone('no such palette')
      }),
  )
  .get('/card.png', { fixed: true }, async () => png(await cardPng(fallback)))
  .get('/apple-touch-icon.png', { fixed: true }, () => png(touchIconPng(fallback)))
  .get('/favicon.ico', { fixed: true }, () => binary(faviconIco(fallback), 'image/x-icon'))
  .get('/robots.txt', { fixed: true }, () => text(ROBOTS, 'text/plain'))
  .get('/sitemap.xml', { fixed: true }, () => text(sitemapXml(PRERENDERED, changedAt), 'application/xml'))
  .get(LLMS_PATH, { fixed: true }, () => text(llmsText(), 'text/plain'))
  .get(LLMS_FULL_PATH, { fixed: true }, () => text(llmsFullText(), 'text/plain'))
  .get(SKILLS_PATH, { fixed: true }, () =>
    skill ? text(skillsIndex(skill), 'application/json') : gone('the skill did not load'),
  )
  .get(SKILL_ARCHIVE_PATH, { fixed: true }, () =>
    skill ? binary(Buffer.from(skill.archive, 'base64'), 'application/gzip') : gone('the skill did not load'),
  )
  .get(AGENT_SEARCH_PATH, ({ query }) => copies.search(String(query.q ?? '')))
  .query(AGENT_SEARCH_PATH, { parse: 'none' }, ({ request }) => copies.query(request))
  .all(AGENT_SEARCH_PATH, () => refused('Ask with GET, HEAD or QUERY.', 405, { allow: 'GET, HEAD, QUERY' }))
