import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { dumpDom } from './chrome.ts'

const SITE = join(import.meta.dir, '../../site')
const OUT = process.env.DS_OUT as string
const PROJECT = process.env.DS_PROJECT as string
const ONLY = (process.env.DS_CARDS ?? '').split(',').filter(Boolean)
const COMPONENTS = join(PROJECT, 'components')

// eslint-disable-next-line typescript/no-explicit-any -- modules come in by path, typed as documentation only
type Any = any
const imp = (path: string): Promise<Any> => import(`${SITE}/${path}`)
const lucide: Any = await import(Bun.resolveSync('lucide', SITE))

const { themes, gate, fallback } = await imp('lib/builtin.ts')
const { marketplaces } = await imp('lib/marketplaces.ts')
const gallery = await imp('lib/gallery.ts')
const works = await imp('lib/works.ts')
const { artFor, placesFoundFor } = await imp('lib/key-art.ts')
const { CATEGORIES, categoriesFrom } = await imp('lib/categories.ts')
const { menuPlaces, menuWork, releaseUrl } = await imp('lib/menu.ts')
const { DOCS_HOME, menuDocs } = await imp('lib/docs.ts')
const { inMode } = await imp('lib/themes.ts')
const { wearStyle } = await imp('lib/wear.ts')
const { gateMarks, gatePassed } = await imp('lib/gate.ts')
const { dotsOf, searchPalette, searchPalettes } = await imp('lib/search-data.ts')
const { sceneLines, useOf } = await imp('lib/sessions.ts')
const { builderData } = await imp('lib/builder-page.ts')
const { Icon } = await imp('lib/icons.tsx')
const pkg = (await import(`${SITE}/../package.json`)).default
const repo = (await import(`${SITE}/repo.json`)).default
const castFile = (await import(`${SITE}/cast.json`)).default

const ui = {
  ...(await imp('components/ui/badge.tsx')),
  ...(await imp('components/ui/button.tsx')),
  ...(await imp('components/ui/kbd.tsx')),
  ...(await imp('components/ui/melt-card.tsx')),
  ...(await imp('components/ui/radio-group.tsx')),
  ...(await imp('components/ui/tabs.tsx')),
  ...(await imp('components/ui/toggle.tsx')),
  ...(await imp('components/ui/toggle-group.tsx')),
  ...(await imp('components/ui/input-group.tsx')),
  ...(await imp('components/ui/empty.tsx')),
  ...(await imp('components/ui/search-field.tsx')),
}
const parts = {
  ...(await imp('components/browse.tsx')),
  ...(await imp('components/builder-page.tsx')),
  ...(await imp('components/builder-parts.tsx')),
  ...(await imp('components/cast-members.tsx')),
  ...(await imp('components/command-row.tsx')),
  ...(await imp('components/docs-frame.tsx')),
  ...(await imp('components/palette-mark.tsx')),
  ...(await imp('components/ansi-strip.tsx')),
  ...(await imp('components/tab-mark.tsx')),
  ...(await imp('components/tab-window.tsx')),
  ...(await imp('lib/marks.ts')),
  ...(await imp('components/github-link.tsx')),
  ...(await imp('components/mode-switch.tsx')),
  ...(await imp('components/nav-drawer.tsx')),
  ...(await imp('components/page-head.tsx')),
  ...(await imp('components/palette-parts.tsx')),
  ...(await imp('components/site-footer.tsx')),
  ...(await imp('components/site-header.tsx')),
  ...(await imp('components/site-menus.tsx')),
  ...(await imp('components/site-search.tsx')),
  ...(await imp('components/terminal-frame.tsx')),
  ...(await imp('components/support-table.tsx')),
  ...(await imp('components/terminal.tsx')),
  ...(await imp('components/window-mode.tsx')),
  ...(await imp('components/work-art.tsx')),
  ...(await imp('components/work-parts.tsx')),
  ...(await imp('components/workspace.tsx')),
  ...(await imp('components/workspace-shell.tsx')),
}

const known = { version: pkg.version as string, repo }
const everyTheme = [...themes, ...marketplaces.flatMap((one: Any) => one.palettes)]
const listings = gallery.shelvesOf(themes, marketplaces, known)
const entries = works.workEntries(everyTheme, artFor, placesFoundFor, dotsOf)
const held = CATEGORIES.filter((category: Any) =>
  entries.some((entry: Any) => categoriesFrom(entry.places).includes(category.slug)),
)
const fallbackWork = entries.find((entry: Any) => entry.id === fallback.work?.id)
const facts = {
  ...known,
  menu: {
    places: menuPlaces(entries, held),
    markets: {
      ids: listings.map((shelf: Any) => shelf.id),
      covers: entries.slice(0, 4).map(({ facets }: Any) => ({ art: null, facets })),
    },
    strips: works.leadsOf(themes).slice(0, 3).map(works.ansiStyle),
    inUse: fallbackWork ? menuWork(fallbackWork) : null,
    ...menuDocs(),
    release: { version: known.version, url: releaseUrl(gallery.REPO_URL, known.version) },
  },
}

const named = (name: string): Any => everyTheme.find((theme: Any) => theme.name === name)

const searchRows: Any[] = works.byWork(themes).map((shelf: Any) => {
  const palettes = searchPalettes(shelf)

  const work = {
    ...shelf.work,
    path: works.workPath(shelf.work.id),
    art: null,
    frame: null,
    facets: works.facetStyle(works.leadOf(shelf)),
    search: '',
    palettes,
  }

  return { work, palettes, market: null }
})

const searched = async (popup: string, id: string, worn: string): Promise<string> => {
  const at = searchRows.find((row) => row.work.id === id)
  const rows = [at, ...searchRows.filter((row) => row !== at)].slice(0, 7)
  const cast = await parts.SearchCast({ row: at, shown: at.palettes.slice(0, 12), columns: 3, query: '', worn })
  const [open = '', ...shut] = await Promise.all(
    rows.map((row) => parts.SearchWorkRow({ row, query: '', links: false })),
  )

  const list = [
    open.replace('data-search-work', 'data-big data-search-work').replace(/<\/div>$/, `${cast}</div>`),
    ...shut,
  ]
    .join('')
    .replaceAll('data-search-work=', 'data-folds data-search-work=')

  return fill(popup, 'data-search-list', list)
}

const lit = (html: string, value: string) =>
  html.replace(
    `data-slot="combobox-item" data-value="${value}"`,
    `data-slot="combobox-item" data-highlighted data-value="${value}"`,
  )

const ASIDE = [
  'data-header-edge="side"',
  'data-header-edge="top"',
  'id="site-search"',
  'id="menu-browse"',
  'id="menu-builder"',
  'id="menu-docs"',
  'id="nav-drawer"',
]

const rowOf = (header: string) => ASIDE.reduce((html, marker) => html.replace(cut(html, marker), ''), header)

const toolsOf = (header: string) =>
  `<div style="display:flex;justify-content:flex-end;width:640px;overflow:clip"><div style="flex:none;width:1100px">${rowOf(header)}</div></div>`

const searching = (header: string, query: string) =>
  toolsOf(
    header
      .replace('data-search-box', 'data-search-box data-expanded')
      .replace('data-slot="combobox-input"', `data-slot="combobox-input" value="${query}"`),
  )

const inHeader = (html: string, style = '') =>
  `<div data-site-header style="height:auto;margin:0;${style}">${html}</div>`

const docked = (popup: string, width: number, left: number) =>
  `<style>[data-dock][open]>*{opacity:1!important}</style>${inHeader(opened(popup, `--grown:1;position:relative;width:${width}px`), `position:relative;top:-4px;z-index:11;margin:0 0 0 ${left}px`)}`

const miku = named('hatsune-miku')
const asuka = named('souryuu-asuka-langley')
const rei = named('ayanami-rei')
const ofWork = (id: string): Any[] => themes.filter((theme: Any) => theme.work?.id === id)

const pages = {
  markets: await parts.BrowseMarketplaces({ shelves: listings, works: entries.length, facts }),
  game: await parts.BrowseWorks({
    entries,
    categories: held,
    shelves: listings,
    facts,
    category: held.find((one: Any) => one.slug === 'game'),
  }),
  builder: await parts.BuilderPage({ ...builderData(null), facts, shared: null }),
  workspace: await parts.MarketplaceWorkspace({
    marketplace: null,
    palettes: themes,
    theme: miku,
    gate,
    facts,
    faceFor: () => null,
  }),
}

const VOID = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source', 'col', 'wbr'])

function tagEnd(html: string, start: number): number {
  let quote = ''

  for (let at = start; at < html.length; at++) {
    const char = html[at] as string

    if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === '>') return at + 1
  }

  throw new Error('unclosed start tag')
}

function cut(html: string, marker: string, nth = 0): string {
  let at = -1

  for (let index = 0; index <= nth; index++) {
    at = html.indexOf(marker, at + 1)

    if (at < 0) throw new Error(`no ${marker} (${nth})`)
  }

  const start = html.lastIndexOf('<', at)
  const tag = (/^<([a-zA-Z][\w-]*)/.exec(html.slice(start)) as RegExpExecArray)[1] as string

  if (VOID.has(tag)) return html.slice(start, tagEnd(html, start))
  const re = new RegExp(`<(/?)${tag}(?=[\\s>/])`, 'g')
  re.lastIndex = start
  let depth = 0

  for (let found = re.exec(html); found; found = re.exec(html)) {
    depth += found[1] ? -1 : 1

    if (depth === 0) return html.slice(start, html.indexOf('>', found.index) + 1)
  }

  throw new Error(`unclosed ${tag} at ${marker}`)
}

function retag(html: string, edit: (tag: string) => string): string {
  const end = tagEnd(html, 0)

  return edit(html.slice(0, end)) + html.slice(end)
}

const withStyle = (tag: string, style: string) =>
  / style="/.test(tag) ? tag.replace(/ style="/, ` style="${style};`) : tag.replace(/>$/, ` style="${style}">`)

function opened(html: string, style = ''): string {
  return retag(html, (tag) => {
    const open = tag
      .replace(/ popover="(auto|manual)"/, '')
      .replace(/ data-closed(="")?/, ' data-open')
      .replace(/^<([\w-]+)/, '<$1 open')

    return style ? withStyle(open, style) : open
  })
}

function unfolded(html: string): string {
  return retag(html, (tag) => tag.replace(/ data-closed(="")?/, '').replace(/^<details/, '<details open data-open'))
}

const lightView = (html: string) => html.replace(cut(html, 'data-view="dark"'), '').replace(' data-view="light"', '')

function fill(html: string, marker: string, inner: string): string {
  const element = cut(html, marker)
  const start = element.slice(0, tagEnd(element, 0))
  const close = element.slice(element.lastIndexOf('</'))

  return html.replace(element, () => start + inner + close)
}

const icon = (node: string, cls?: string) => Icon({ node: lucide[node], class: cls })
const note = (text: string) => `<p class="mb-2 font-mono text-2xs text-muted-foreground">${text}</p>`
const row = (inner: string, gap = 12) =>
  `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:${gap}px">${inner}</div>`
const col = (inner: string, gap = 20) => `<div style="display:grid;gap:${gap}px;min-width:0">${inner}</div>`
const page = (inner: string) => `<div style="padding:24px">${inner}</div>`
const bleed = (label: string, inner: string) =>
  `<div><div style="padding:16px 24px 0">${note(label)}</div>${inner}</div>`
const cell = (label: string, inner: string) => `<div style="min-width:0">${note(label)}${inner}</div>`
const windowed = (inner: string) =>
  `<div class="rounded-lg bg-(--bg) p-2 text-(--fg)" style="${wearStyle(asuka)}">${inner}</div>`

type Card = { name: string; group: string; width?: number; height?: number; body: () => Promise<string> }

const PRIMITIVES = 'Primitives · components/ui'
const TTHEME = 'ttheme · components'

const B = ui.Badge
const Btn = ui.Button
const LBtn = ui.LinkButton

const cards: Card[] = [
  {
    name: 'Badge',
    group: PRIMITIVES,
    body: async () => {
      const picture = await parts.WorkArt({
        art: null,
        facets: works.facetStyle(rei),
        sizes: '320px',
        class: 'absolute inset-0 -z-10',
      })

      return page(
        col(`
        ${cell(
          'outline (default)',
          row(`
            ${await parts.MarketBadge({ builtin: true })}
            ${await parts.MarketBadge({ builtin: false })}
            ${await B({ variant: 'outline', children: 'n/a' })}
            ${await B({ variant: 'outline', children: 'Default' })}`),
        )}
        ${cell(
          'success, warning',
          row(`
            ${await B({ variant: 'success', children: '≥ 7' })}
            ${await B({ variant: 'success', children: '≤ 0' })}
            ${await B({ variant: 'warning', children: 'under 4.5' })}
            ${await B({ variant: 'warning', children: 'no license stated' })}`),
        )}
        ${cell(
          'glass, over a picture',
          `<div class="relative isolate overflow-hidden rounded-lg" style="width:420px;height:96px;padding:14px">${picture}${row(`
            ${await B({ variant: 'glass', children: 'In use' })}
            ${await parts.MarketBadge({ builtin: false, variant: 'glass' })}
            ${await parts.MarketBadge({ builtin: true, variant: 'glass' })}
            ${await B({ variant: 'glass', class: 'px-2 py-0.75 font-mono text-2xs', children: 'Anime' })}
            ${await B({ variant: 'glass', children: 'Draft' })}`)}</div>`,
        )}`),
      )
    },
  },
  {
    name: 'Button',
    group: PRIMITIVES,
    body: async () => {
      const variants = ['default', 'main', 'outline', 'muted', 'glass', 'ghost']
      const sizes = ['xl', 'md', 'default', 'sm', 'xs', 'chip']
      const icons = ['icon-lg', 'icon-md', 'icon', 'icon-round', 'icon-sm']
      const windowed = await parts.TerminalFrame({
        style: wearStyle(asuka),
        title: '~/dotfiles',
        controls: await Btn({ variant: 'scene', size: 'icon-sm', 'aria-label': 'new tab', children: icon('Plus') }),
        class: 'w-72',
        children: '',
      })

      return page(
        col(`
        ${cell(
          'variant (size default)',
          row((await Promise.all(variants.map((variant) => Btn({ variant, children: variant })))).join(''), 8),
        )}
        ${cell(
          'size (outline)',
          row(
            (await Promise.all(sizes.map((size) => Btn({ variant: 'outline', size, children: size })))).join('') +
              (
                await Promise.all(
                  icons.map((size) =>
                    Btn({ variant: 'outline', size, 'aria-label': size, children: icon('ArrowRight') }),
                  ),
                )
              ).join(''),
            8,
          ),
        )}
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px">
          ${cell(
            'lead xl (the landing; under 1180px wide it turns background)',
            await LBtn({ variant: 'lead', size: 'xl', href: '#', children: `Browse Palettes${icon('ArrowRight')}` }),
          )}
          ${cell(
            'main md, outline icon-md (the phone’s menu)',
            row(`
              ${await LBtn({ variant: 'main', size: 'md', href: '#', children: 'Install' })}
              ${await Btn({ variant: 'outline', size: 'icon-md', 'aria-label': 'close menu', children: icon('X', 'size-5') })}`),
          )}
          ${cell(
            'outline icon-round (a dialog’s close)',
            await Btn({ variant: 'outline', size: 'icon-round', 'aria-label': 'close', children: icon('X') }),
          )}
          ${cell('muted chip (workspace)', row(await parts.PaletteFacts({ theme: miku, gate }), 8))}
          ${cell(
            'ghost icon-sm (copy, undo)',
            row(`
              ${await Btn({ variant: 'ghost', size: 'icon-sm', 'aria-label': 'undo', children: icon('Undo2') })}
              ${await Btn({ variant: 'ghost', size: 'icon-sm', 'aria-label': 'copy', children: icon('Copy') })}
              ${await Btn({ variant: 'ghost', size: 'sm', 'aria-current': 'page', children: 'aria-current' })}`),
          )}
          ${cell('scene icon-sm (in a window)', windowed)}
        </div>`),
      )
    },
  },
  {
    name: 'Collapsible',
    group: PRIMITIVES,
    body: async () => {
      const drawer = await parts.NavDrawer({ menu: facts.menu, current: '/browse', stars: repo.stars })
      const nav = cut(drawer, '<nav aria-label="site" class="grid"')
      const navOpen = nav.replace(/<details data-slot="collapsible"[^>]*>/, (tag) => unfolded(tag))
      const tree = cut(pages.workspace, 'data-tree')
      const open = cut(tree, 'data-name="vocaloid')
      const shown = [open, cut(tree, 'data-slot="collapsible"', 0), cut(tree, 'data-slot="collapsible"', 1)].join('')

      return page(`<div style="display:grid;grid-template-columns:340px 300px;gap:40px;align-items:start">
        ${cell('look="round" (the drawer)', navOpen)}
        ${cell('row="md" (the workspace tree)', `<div class="grid">${shown}</div>`)}
      </div>`)
    },
  },
  {
    name: 'Dialog',
    group: PRIMITIVES,
    height: 760,
    body: async () => {
      const dialog = cut(pages.builder, 'id="builder-export"')

      return `<div style="background:var(--overlay);padding:40px 24px;height:760px;box-sizing:border-box">${opened(dialog, 'position:relative')}</div>`
    },
  },
  {
    name: 'Empty',
    group: PRIMITIVES,
    body: async () =>
      page(`<div style="display:grid;grid-template-columns:300px 420px;gap:32px;align-items:start">
        ${cell('size="row" (a list that filters to nothing)', `<div class="rounded-lg border border-border">${await ui.Empty({ children: `No page matches ${await ui.EmptyFace({})}` })}</div>`)}
        ${cell(
          'size="block": EmptyTitle, a line, EmptyActions',
          `<div class="rounded-lg border border-border">${await ui.Empty({
            size: 'block',
            children: `${await ui.EmptyTitle({ children: `No work matches “zzz” ${await ui.EmptyFace({})}` })}<span class="text-sm">Ask for one, or make it yourself.</span>${await ui.EmptyActions({ children: `${await LBtn({ variant: 'outline', size: 'sm', href: '#', children: 'Request a character' })}${await LBtn({ size: 'sm', href: '#', children: 'Make one' })}` })}`,
          })}</div>`,
        )}
      </div>`),
  },
  {
    name: 'SearchField',
    group: PRIMITIVES,
    body: async () => {
      const about = cut(pages.builder, 'data-panel-body="about"')
      const name = cut(about, '<label for="builder-about-name"')
      const field = (size: string, label: string, shortcut?: string) =>
        ui.SearchField({ size, placeholder: label, 'aria-label': label, shortcut })

      return page(`<div style="display:grid;grid-template-columns:360px 360px;gap:32px;align-items:start">
        ${col(`
          ${cell('size="sm" (the builder’s drafts)', await field('sm', 'Search the drafts'))}
          ${cell('size="md": the workspace’s side, with ⌘K, and a work’s characters', col(`${await field('md', 'Search works or palettes', 'k')}${await field('md', 'Find a character')}`, 8))}
          ${cell('default, 40px, shortcut="k" (docs menu)', await field('default', 'Search docs', 'k'))}
        `)}
        ${col(`
          ${cell('InputGroup underneath: addon inline-start', await ui.InputGroup({ children: `${await ui.InputGroupAddon({ children: icon('Search') })}${await ui.InputGroupInput({ type: 'search', placeholder: 'Anything', 'aria-label': 'anything' })}` }))}
          ${cell('Input class="h-9 font-mono text-sm" (builder)', name)}
        `)}
      </div>`)
    },
  },
  {
    name: 'Kbd',
    group: PRIMITIVES,
    body: async () =>
      page(
        row(
          `
        ${cell('ShortcutKbd letter="k" (ctrl k off Apple’s platforms)', await ui.ShortcutKbd({ letter: 'k' }))}
        ${cell('on Apple’s platforms', await ui.Kbd({ children: '<span>⌘</span>k' }))}
        ${cell('variant="bare" (the header’s search cell)', await ui.ShortcutKbd({ letter: 'K', variant: 'bare' }))}`,
          40,
        ),
      ),
  },
  {
    name: 'Popover',
    group: PRIMITIVES,
    body: async () => {
      const gatePanel = opened(cut(pages.workspace, 'id="workspace-gate"'), 'position:relative')
      const chips = await parts.PaletteFacts({ theme: miku, gate })
      const contrast = cut(chips, 'popovertarget="workspace-gate"').replace('<button', '<button data-popup-open')
      const card = await imp('components/ui/popover.tsx').then(({ Popover }) =>
        Popover({
          id: 'sample-card',
          variant: 'card',
          label: 'add to ttheme',
          children: `<p class="font-display text-display-sm font-black">Add to ttheme</p>${parts.CommandRow({ command: 'ttheme add ~/Downloads/original.toml' })}`,
        }),
      )
      const table = cut(await parts.SupportTables({ icons: {} }), 'data-slot="support"')
      const head = table.slice(0, table.indexOf('<tbody>') + 7)
      const rows = [...table.matchAll(/<tr>[\s\S]*?<\/tr>/g)].slice(1).map(([one]) => one)
      const shown = rows.filter((one) => /popovertarget="[^"]*"/.test(one)).slice(0, 3)
      const noted = shown.join('')
      const mark = /popovertarget="(support-[^"]+)"/.exec(noted)?.[1] as string
      const tableOf = `${head}${noted}</tbody></table></div></div></section>`

      return page(`<div style="display:grid;grid-template-columns:repeat(2,max-content);gap:32px;align-items:start">
        ${cell('variant="panel" inset="padded", align="start"', col(`${row(contrast)}${gatePanel}`, 8))}
        ${col(`
          ${cell('variant="card"', opened(card, 'position:relative'))}
          ${cell('variant="note": what a support mark opens on hover', opened(cut(noted, `id="${mark}"`), 'position:relative'))}
        `)}
      </div>
      <div style="margin-top:32px;width:736px">${cell('a support table, its marks with an Info glyph open a note', `<div data-doc-body>${tableOf}</div>`)}</div>`)
    },
  },
  {
    name: 'RadioGroup',
    group: PRIMITIVES,
    body: async () => {
      const def = cut(pages.builder, 'data-slot="radio-group" data-variant="default"')
      const views = await parts.TerminalFrame({
        style: wearStyle(asuka),
        tabs: cut(pages.workspace, 'data-slot="radio-group" data-variant="window"'),
        children: '<div class="h-8"></div>',
      })
      const sort = cut(pages.markets, 'aria-label="sort"')
      const cast = ofWork('evangelion').slice(0, 3)
      const dot = await ui.RadioGroup({
        variant: 'dot',
        label: 'try a character',
        children: (
          await Promise.all(
            cast.map((theme: Any, at: number) =>
              ui.RadioGroupItem({
                variant: 'dot',
                name: 'lead-pick',
                value: theme.name,
                checked: at === 0,
                children: `<span class="sr-only" translate="no">${theme.name}</span>`,
              }),
            ),
          )
        ).join(''),
      })

      return page(
        col(`
        ${cell('default (builder: values in the list)', def)}
        ${cell('underline (browse: sort)', `<div style="display:flex;justify-content:flex-end">${sort}</div>`)}
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px">
          ${cell('window (the tabs of a terminal window: the workspace’s views)', views)}
          ${cell('dot (the landing’s “try a character”)', windowed(`<div style="display:flex;justify-content:center">${dot}</div>`))}
        </div>`),
      )
    },
  },
  {
    name: 'ScrollArea',
    group: PRIMITIVES,
    body: async () => {
      const { ScrollArea } = await imp('components/ui/scroll-area.tsx')
      const { RowLink } = await imp('components/ui/row.tsx')
      const names = themes.slice(0, 12).map((theme: Any) => theme.name)
      const rows = names.map((name: string, at: number) =>
        RowLink({
          href: '#',
          size: 'sm',
          'aria-current': at === 1 ? 'page' : undefined,
          children: `<span translate="no">${name}</span>`,
        }),
      )
      const area = (corners: string, state: string) =>
        `<div class="flex flex-col overflow-hidden rounded-lg border border-border bg-card" style="height:240px">${(
          ScrollArea({
            corners,
            class: 'flex-1',
            children: `<div class="grid min-h-0 flex-1 content-start overflow-y-auto overscroll-contain p-2">${rows.join('')}</div>`,
          }) as string
        ).replace(
          '<scroll-bar',
          `<scroll-bar ${state} data-on style="display:block;--track:208px;--size:120px;--pos:24px;--lag:0px"`,
        )}</div>`

      return page(`<div style="display:grid;grid-template-columns:repeat(2,300px);gap:32px">
        ${cell('at rest', area('round', ''))}
        ${cell('while it scrolls: the cursor’s color and its trail', area('round', 'data-scrolling'))}
      </div>`)
    },
  },
  {
    name: 'Tabs',
    group: PRIMITIVES,
    body: async () => {
      const track = cut(pages.builder, 'data-panels')
      const panes = await parts.TerminalFrame({
        style: wearStyle(asuka),
        tabs: cut(pages.builder, 'data-panes'),
        children: '<div class="h-8"></div>',
      })
      const exportTabs = cut(pages.builder, 'aria-label="export as"')
      const counted = await ui.TabsList({
        label: 'sidebar',
        variant: 'track',
        class: 'w-full',
        children: (
          await Promise.all(
            [
              ['colors', 'Colors', true, ''],
              ['drafts', 'Drafts', false, await ui.TabsCount({ children: '3' })],
            ].map(([value, label, selected, count]) =>
              ui.TabsTrigger({ variant: 'track', value, selected, children: `${label}${count}` }),
            ),
          )
        ).join(''),
      })

      return page(
        col(`
        ${cell('plain list + underline triggers (the export dialog)', `<div style="max-width:560px">${exportTabs}</div>`)}
        <div style="display:grid;grid-template-columns:repeat(2,320px);gap:32px">
          ${cell('track (the builder’s sidebar head)', `<div class="flex h-12 items-center rounded-lg border border-border px-2">${track}</div>`)}
          ${cell('track + TabsCount', `<div class="flex h-12 items-center rounded-lg border border-border px-2">${counted}</div>`)}
          ${cell('window (the tabs of the builder’s window)', panes)}
        </div>`),
      )
    },
  },
  {
    name: 'ToggleGroup',
    group: PRIMITIVES,
    body: async () => {
      const rows = cut(pages.game, 'data-genre-filter').replace(
        'aria-pressed="false"',
        'aria-pressed="true" data-pressed',
      )
      const windowed = (inner: string, attrs = '') =>
        `<div ${attrs} class="inline-flex rounded-lg bg-(--bg) p-2 text-(--fg)" style="${wearStyle(asuka)}">${inner}</div>`

      return page(
        col(`
        <div style="display:grid;grid-template-columns:repeat(3,max-content);gap:32px">
          ${cell('WindowMode, following the page', windowed(await parts.WindowMode({})))}
          ${cell('WindowMode, its own mode (light)', windowed(await parts.WindowMode({}), 'data-window-mode="light"'))}
          ${cell('EditMode (builder)', windowed(await parts.EditMode({ made: 'dark', editing: 'dark' })))}
        </div>
        ${cell('a ChoiceRow’s tabs (runners)', `<div style="max-width:420px">${await parts.InitRow({})}</div>`)}
        ${cell('Toggle variant="row", one pressed (browse’s genre filter)', `<div style="width:264px">${rows}</div>`)}
`),
      )
    },
  },

  {
    name: 'CastMembers',
    group: TTHEME,
    body: async () => {
      const held = ofWork('evangelion')
        .slice(0, 3)
        .map((theme: Any, at: number) =>
          parts.PickRow({
            pick: {
              slot: {
                id: theme.name,
                native: theme.character?.native?.[0] ?? null,
                lang: 'ja',
                picture: null,
                tones: works.swatchStyle(theme),
                lead: at === 0,
              },
              theme,
            },
            market: false,
            current: at === 0,
          }),
        )
      const asked = ((castFile.evangelion ?? Object.values(castFile)[0] ?? []) as Any[])
        .slice(0, 2)
        .map((member) => parts.Member({ member: { ...member, picture: null }, lang: 'ja' }))
      const list = await parts.CastList({
        children: (await Promise.all([...held, ...asked, parts.Request({ work: 'Evangelion' })])).join(''),
      })

      return page(
        `<div style="display:grid;grid-template-columns:264px 1fr;gap:40px;align-items:start">${col(`
        ${cell('CastHead: the count and the field that narrows the list', await parts.CastHead({ count: 5 }))}
        ${cell('CastList: palettes to pick, members without one, a request', list)}`)}
        ${cell('CastNone', await parts.CastNone({ query: 'kaji', work: 'Evangelion' }))}</div>`,
      )
    },
  },
  {
    name: 'CommandRow',
    group: TTHEME,
    body: async () => {
      const copied = (await parts.CommandRow({ command: 'ttheme use ayanami-rei' })).replace(
        'data-copy-hold="1400"',
        'data-copy-hold="1400" data-copied',
      )
      const tip =
        '<div data-slot="tip" aria-hidden="true" style="position:absolute;top:-38px;right:-20px">Copied (・ω・)</div>'

      return page(
        col(`
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px">
          ${cell('CommandRow', await parts.CommandRow({ command: 'ttheme marketplace add alice/ttheme-pastel' }))}
          ${cell('after a copy: Check, and the tip', `<div style="position:relative;margin-top:30px">${copied}${tip}</div>`)}
          ${cell('InitRow (a ChoiceRow of runners)', await parts.InitRow({}))}
          ${cell('class="bg-card" on a card', `<div class="rounded-lg border bg-muted/65 p-4">${await parts.CommandRow({ command: 'npx ttheme init', class: 'bg-card' })}</div>`)}
        </div>`),
      )
    },
  },
  {
    name: 'PaletteMark',
    group: TTHEME,
    body: async () => {
      const names = [
        'hatsune-miku',
        'souryuu-asuka-langley',
        'ayanami-rei',
        'gotoh-hitori',
        'kita-ikuyo',
        'akemi-homura',
        'makise-kurisu',
        'kagamine-rin',
      ]
      const list = (
        await Promise.all(
          names.map(
            async (name) =>
              `<li class="flex items-center gap-2.5 text-sm">${await parts.PaletteMark({ colors: parts.markColors(named(name)) })}<span class="font-display font-extrabold" translate="no">${name}</span></li>`,
          ),
        )
      ).join('')
      const head = await parts.WorkspaceHead({ theme: asuka })

      return page(`<div style="display:grid;grid-template-columns:260px 1fr;gap:40px;align-items:start">
        ${cell('PaletteMark colors={markColors(theme)}', `<ul class="grid gap-2.5">${list}</ul>`)}
        ${col(`
          ${cell('no colors: the page’s palette (--bg, --mark0…2)', row(`${await parts.PaletteMark({})}<span class="font-display text-sm font-extrabold after:content-(--wear-name)" translate="no"></span>`, 10))}
          ${cell('beside a palette title (workspace)', `<div class="flex items-center gap-2.5">${head}</div>`)}
        `)}
      </div>`)
    },
  },
  {
    name: 'AnsiStrip',
    group: TTHEME,
    body: async () => {
      const names = ['hatsune-miku', 'souryuu-asuka-langley', 'gotoh-hitori', 'akemi-homura']
      const tracks = (
        await Promise.all(
          names.map(
            async (name) =>
              `<li class="grid gap-1.5"><span class="font-display text-sm font-extrabold" translate="no">${name}</span>${await parts.AnsiStrip({ theme: named(name) })}</li>`,
          ),
        )
      ).join('')

      return page(`<div style="display:grid;grid-template-columns:300px 1fr;gap:40px;align-items:start">
        ${cell('AnsiStrip theme={theme}: ansi0–7 over ansi8–15', `<ul class="grid gap-3.5">${tracks}</ul>`)}
        ${col(`
          ${cell('size="chip": the workspace’s Colors chip', await parts.AnsiStrip({ theme: miku, size: 'chip' }))}
          ${cell('size="menu": a draft in the Builder menu', `<div style="width:240px">${await parts.AnsiStrip({ theme: asuka, size: 'menu' })}</div>`)}
          ${cell('size="fill": the builder’s seeds, after the four base colors', `<div class="flex h-6 w-72 overflow-hidden rounded-md">${await parts.AnsiStrip({ theme: rei, size: 'fill' })}</div>`)}
        `)}
      </div>`)
    },
  },
  {
    name: 'TabMark',
    group: TTHEME,
    body: async () => {
      const names = ['hatsune-miku', 'souryuu-asuka-langley', 'ayanami-rei', 'kita-ikuyo']
      const marks = row(
        (
          await Promise.all(
            names.flatMap((name) =>
              [false, true].map((on) => parts.TabMark({ colors: parts.markColors(named(name)), on })),
            ),
          )
        ).join(''),
        14,
      )
      const tabs = await parts.TerminalFrame({
        style: wearStyle(rei),
        title: '~ — zsh — 100×26',
        tabs: await parts.WindowTabs({ themes: names.map(named), active: rei.name }),
        children: await parts.TerminalScreen({
          lines: sceneLines('shell', useOf(rei)),
          class: 'px-4 py-3 text-code',
        }),
      })
      const ticks = await parts.TileTicks({ colors: names.map((name) => parts.markColors(named(name))[1]), at: 1 })

      return page(
        col(`
        <div style="display:grid;grid-template-columns:300px 1fr;gap:40px;align-items:start">
          ${cell('TabMark colors={markColors(theme)}: off, then on', marks)}
          ${cell('TabMouth: a Browse tile’s ticks, one per palette', `<div class="flex w-40 items-end gap-1">${ticks}</div>`)}
        </div>
        ${cell('WindowTabs under a window’s title: the tab in use smiles and joins the screen', `<form>${tabs}</form>`)}
        ${cell('WindowTabs on a phone: one row, the others keep their marks alone', `<form style="max-width:366px">${tabs}</form>`)}`),
      )
    },
  },
  {
    name: 'GateList',
    group: TTHEME,
    body: async () => {
      const community = marketplaces[0].palettes.map((theme: Any) => inMode(theme, 'light'))
      const other = community.find((theme: Any) => theme.gate.some(Number.isNaN)) ?? community[0]
      const panel = async (theme: Any, where: boolean) =>
        `<div class="grid gap-3 rounded-3xl border-2 border-primary bg-popover p-4 shadow-lg" style="width:400px">
          ${await parts.ChecksHead({ summary: `${theme.name} passes ${gatePassed(theme, gate)} of ${gate.length}${where ? ', which only advise' : ''}` })}
          ${await parts.GateList({ theme, gate })}
        </div>`
      const shown = inMode(miku, 'dark')

      return page(`<div style="display:grid;grid-template-columns:repeat(2,max-content);gap:32px;align-items:start">
        ${cell(`built-in: ${shown.name}, dark`, col(`${row(await parts.GateButton({ marks: gateMarks(shown, gate) }))}${await panel(shown, false)}`, 8))}
        ${cell(`community: ${other.id}, light`, col(`${row(await parts.GateButton({ marks: gateMarks(other, gate) }))}${await panel(other, true)}`, 8))}
        ${cell('GateButton for a draft that fails two checks', row(await parts.GateButton({ marks: gate.map((_: unknown, index: number) => index !== 1 && index !== 5) })))}
      </div>`)
    },
  },
  {
    name: 'Lockup',
    group: TTHEME,
    body: async () => {
      const header = await parts.SiteHeader({ current: '/docs', facts })
      const footer = await parts.SiteFooter({ facts })
      const mark = (await imp('components/mark.tsx')).Mark
      const lockup = (html: string) => cut(html, 'data-slot="lockup"')

      return page(
        col(`
        <div style="display:flex;gap:48px;align-items:end;flex-wrap:wrap">
          ${cell('text-display-sm (header), text-display-md (footer)', row(inHeader(lockup(header)) + lockup(footer), 24))}
          ${cell('Mark alone, at 64px', `<span style="display:inline-flex;font-size:64px">${await mark()}</span>`)}
        </div>
        ${cell('the footer’s mega Wordmark (leading 0.85), in --bg on --cu', `<div class="overflow-hidden rounded-lg" style="background:var(--cu);color:var(--bg);height:150px">${cut(footer, 'data-footer-mega')}</div>`)}`),
      )
    },
  },
  {
    name: 'MarketShelf',
    group: TTHEME,
    body: async () => {
      const whole = cut(pages.markets, `<section data-shelf="${listings[0].id}"`)
      const list = cut(whole, 'aria-label="works"')
      const tiles = Array.from({ length: 7 }, (_, at) => cut(list, '<li', at)).join('')
      const shelf = whole.replace(list, () => fill(list, 'aria-label="works"', `${tiles}${cut(list, 'data-every')}`))

      return `<div style="padding:24px 20px">${cell('MarketShelf', shelf)}</div>`
    },
  },
  {
    name: 'MeltCard',
    group: TTHEME,
    body: async () =>
      page(
        col(`
        <div style="display:grid;grid-template-columns:228px 228px;gap:20px;align-items:start">
          ${cell('feature: InUseCard', await parts.InUseCard({ work: facts.menu.inUse, href: '#' }))}
          ${cell('feature: BuilderCard (stripes)', await parts.BuilderCard({}))}
        </div>`),
      ),
  },
  {
    name: 'NavDrawer',
    group: TTHEME,
    height: 824,
    body: async () => {
      const drawer = await parts.NavDrawer({ menu: facts.menu, current: '/browse', stars: repo.stars })
      const sheet = opened(drawer, 'position:relative;height:752px')
      const PHONE = 'width:390px;height:752px;overflow:hidden;border:1px solid var(--border);border-radius:16px'
      const unfoldNth = (html: string, nth: number) => {
        const section = cut(html, '<details data-slot="collapsible"', nth)

        return html.replace(section, () => unfolded(section))
      }

      return `<div data-setting="system" style="display:flex;gap:24px;padding:24px">
        ${cell('Browse open', inHeader(unfoldNth(sheet, 0), PHONE))}
        ${cell('Docs open', inHeader(unfoldNth(sheet, 2), PHONE))}
      </div>`
    },
  },
  {
    name: 'DocsNotice',
    group: TTHEME,
    body: async () =>
      page(
        col(`
        ${cell('DocsNotice over a page’s head', `<div class="grid gap-6">${await parts.DocsNotice({ path: '/docs/guide/use' })}${await parts.PageHead({ trail: [{ label: 'Guide', safeIcon: icon('Signpost', 'size-3.5') }], title: 'How to Use ttheme', safeLede: 'Try palettes on, give each tab, project and ssh host its own, keep presets, switch light and dark, and set a picture behind your text.' })}</div>`)}`),
      ),
  },
  {
    name: 'PageHead',
    group: TTHEME,
    body: async () =>
      page(
        col(`
        ${cell('PageHead with a trail (docs: the group, with its icon)', await parts.PageHead({ trail: [{ label: 'Reference', safeIcon: icon('Library', 'size-3.5') }], title: 'Terminal Support', safeLede: 'One <code>init</code> wires every terminal you pick. Here is what each one shows.' }))}
        ${cell('PageHead alone (the docs’ first page)', await parts.PageHead({ title: DOCS_HOME.title, safeLede: DOCS_HOME.safeLede }))}
        ${cell('Crumbs with links (a work’s page)', await parts.Crumbs({ trail: [{ label: 'Browse', href: '#' }, { label: 'Works' }] }))}`),
      ),
  },
  {
    name: 'SiteFooter',
    group: TTHEME,
    body: async () =>
      col(`${bleed('SiteFooter current="/browse"', await parts.SiteFooter({ facts, current: '/browse' }))}`, 8),
  },
  {
    name: 'SiteHeader',
    group: TTHEME,
    body: async () => {
      const top = await parts.SiteHeader({ current: '/browse', facts })
      const fixed = await parts.SiteHeader({ current: '/builder', facts, fixed: true })
      const menu = cut(top, 'id="menu-browse"')
      const chevronOpen = top.replace(
        /(popovertarget="menu-browse"[^>]*?)data-menu-trigger/,
        '$1data-menu-trigger data-popup-open',
      )

      return `<div data-setting="system">${col(
        `
        ${bleed('at the top of a page: no fill, no line, the palette’s tab ending above the foot', rowOf(top).replace('data-site-header', 'data-site-header style="--barred:0"'))}
        ${bleed('scrolled, or with a menu open: the line, the tab on it, the Browse menu docked', `<div style="margin-bottom:-32px">${rowOf(chevronOpen)}</div>${docked(menu, 802, 124)}`)}
        ${bleed('fixed (workspace, builder)', rowOf(fixed))}
        ${bleed('a row under 600px (a phone, 390px)', `<div class="overflow-hidden rounded-lg border border-border" style="width:390px;margin:0 24px 24px">${rowOf(await parts.SiteHeader({ current: '/', facts }))}</div>`)}`,
        8,
      )}</div>`
    },
  },
  {
    name: 'SiteSearch',
    group: TTHEME,
    height: 800,
    body: async () => {
      const header = await parts.SiteHeader({ current: '/docs', facts, fixed: true })
      const popup = cut(header, 'id="site-search"')
      const foot = (trying: Any) => parts.SearchFoot({ href: gallery.BROWSE_PATH, query: '', trying })
      const footed = async (html: string, trying: Any) => {
        const inner = await foot(trying)

        return html.replace('<div data-search-foot></div>', () => inner)
      }

      const rows = lit(await searched(popup, 'vocaloid', 'hatsune-miku'), 'kagamine-len')
      const ghost = await parts.SearchGhost({ state: 'loading' })

      const waiting = fill(popup, 'data-search-ghost', ghost)
        .replace('data-search-ghost aria-hidden="true" hidden', 'data-search-ghost aria-hidden="true"')
        .replace('data-search-scroll', 'hidden data-search-scroll')

      return page(`<div data-setting="dark" style="display:grid;grid-template-columns:240px 640px;gap:32px;align-items:start">
        ${cell('open before the palettes are in', `<div style="width:640px;zoom:0.375">${searching(header, '')}${docked(await footed(waiting, null), 539, 93)}</div>`)}
        <div>
          ${note('closed: the palette in use, the search and the mode')}
          ${toolsOf(header)}
          <div style="height:24px"></div>
          ${note('open, trying a palette on: the foot holds its ttheme use to copy')}
          ${searching(header, '')}${docked(await footed(rows, named('kagamine-len')), 539, 93)}
        </div>
      </div>`)
    },
  },
  {
    name: 'SwatchGrid',
    group: TTHEME,
    body: async () => {
      const panel = lightView(await parts.SlotsPanel({ theme: inMode(miku, 'light') })).replace(
        'data-copy-hold="1200"',
        'data-copy-hold="1200" data-copied',
      )

      return page(
        cell(
          `SlotsPanel: ${miku.name}, light, bg just copied`,
          `<div class="grid gap-3 rounded-3xl border-2 border-primary bg-popover p-4 shadow-lg" style="width:400px">${panel}</div>`,
        ),
      )
    },
  },
  {
    name: 'TerminalFrame',
    group: TTHEME,
    body: async () => {
      const screen = (scene: string, theme: Any) =>
        parts.TerminalScreen({ lines: sceneLines(scene, useOf(theme)), class: 'px-5 pt-3 pb-4 text-code' })
      const tabs = cut(pages.workspace, 'data-slot="radio-group" data-variant="window"')
      const cast = [rei, asuka, miku]

      return page(`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:start">
        ${cell(
          'title, raised; the page’s palette',
          await parts.TerminalFrame({ title: '~/dotfiles', raised: true, children: await screen('shell', miku) }),
        )}
        ${cell(
          'tabs + mode; another palette (wearStyle)',
          await parts.TerminalFrame({
            style: wearStyle(asuka),
            tabs,
            mode: true,
            raised: true,
            children: await screen('git', asuka),
          }),
        )}
        ${cell(
          'title and tabs; one row under 672px of window',
          `<form>${await parts.TerminalFrame({
            style: wearStyle(rei),
            title: '~ — bun test — 100×26',
            tabs: await parts.WindowTabs({ themes: cast, active: rei.name }),
            children: await screen('test', rei),
          })}</form>`,
        )}
        ${cell(
          'the colors scene; data-window-mode="light"',
          `<div data-window-mode="light">${await parts.TerminalFrame({ style: wearStyle(inMode(asuka, 'light')), title: 'colors', mode: true, children: await screen('colors', asuka) })}</div>`,
        )}
      </div>`)
    },
  },
  {
    name: 'WorkThumb',
    group: TTHEME,
    body: async () => {
      const picks = ['vocaloid', 'evangelion', 'bocchi-the-rock', 'persona-5'].map((id) =>
        entries.find((entry: Any) => entry.id === id),
      )
      const thumb = (entry: Any, extra: Any = {}) =>
        parts.WorkThumb({
          href: entry.path,
          name: entry.name,
          native: entry.native,
          lang: entry.lang,
          dots: entry.dots,
          art: null,
          facets: entry.facets,
          look: entry.look,
          focus: entry.focus,
          sizes: parts.THUMB_SIZES,
          ...extra,
        })
      const tiles = await Promise.all(picks.slice(0, 3).map((entry) => thumb(entry)))
      const also = await thumb(picks[3], { also: 'anime' })
      const p5 = ofWork(picks[2].id)
      const ticks = (await parts.TileTicks({
        colors: p5.map((theme: Any) => searchPalette(theme).look[2]),
        at: 1,
      })) as string
      const scrubbing = (await thumb(picks[2]))
        .replace('data-tile', 'data-tile data-scrubbing')
        .replace(/(<span data-ticks[^>]*>)(<\/span>)/, (_, start, end) => start + ticks + end)
        .replace(/(<span data-tile-palette) hidden/, '$1')
        .replace(/(<span data-tile-palette[^>]*>)/, `$1${p5[1]?.name ?? ''}`)
        .replace(/(<span data-tile-native[^>]*?)class="/, '$1hidden class="')
      const grid =
        'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.25rem),1fr))] gap-4 max-sm:grid-cols-2 max-sm:gap-2.5'

      return page(
        col(`
        ${cell('/browse’s grid (TILES)', `<div class="${grid}">${tiles.join('')}</div>`)}
        <div class="${grid}">
          ${cell('also: a glass badge', also)}
          ${cell('while a pointer scrubs: ticks and the palette', scrubbing)}
        </div>`),
      )
    },
  },
]

const fontCss = (dir: string) => {
  const faces = JSON.parse(readFileSync(join(OUT, 'fonts.json'), 'utf8')) as Any[]
  const rel = (path: string) => relative(dir, join(PROJECT, path))

  return faces
    .map(
      (face) =>
        `@font-face{font-family:'${face.family}';src:url(${rel(face.file)}) format('woff2');font-weight:${face.weight};font-style:${face.style};font-display:block${face.unicodeRange ? `;unicode-range:${face.unicodeRange}` : ''}}`,
    )
    .join('\n')
}

function measure(file: string, width: number, tall: number): number {
  const dir = dirname(file)
  const source = readFileSync(file, 'utf8')
  const probe = join(dir, '.measure.html')
  const head = `<style>${fontCss(dir)}</style><link rel="stylesheet" href="${relative(dir, join(COMPONENTS, 'bundle.css'))}">`
  const script =
    '<script>addEventListener("load",()=>setTimeout(()=>{const d=document.documentElement;document.body.setAttribute("data-h",String(document.body.scrollHeight))},300))</script>'
  writeFileSync(
    probe,
    source
      .replace(/<html[^>]*>/, '<html data-theme="miku">')
      .replace(/<head>/, `<head>${head}`)
      .replace('</body>', `${script}</body>`),
  )
  const dom = dumpDom(probe, width, tall, OUT)
  rmSync(probe)

  return Number(/data-h="(\d+)"/.exec(dom)?.[1] ?? 0)
}

const documentOf = (card: Card, height: number, body: string) =>
  `<!-- @dsCard group="${card.group}" height=${height} -->
<!doctype html>
<html>
<head><meta charset="utf-8"></head>
<body class="bg-background text-foreground font-sans" style="margin:0">${body}</body>
</html>
`

export const NAMES = cards.map(({ name }) => name)

for (const card of cards) {
  if (ONLY.length > 0 && !ONLY.includes(card.name)) continue
  const body = await card.body()
  const file = join(COMPONENTS, card.name, 'preview.html')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, documentOf(card, card.height ?? 400, body))
  const height = card.height ?? Math.ceil(measure(file, card.width ?? 960, 1200) / 8) * 8
  writeFileSync(file, documentOf(card, height, body))
  console.log(`${card.name.padEnd(14)} ${String(height).padStart(5)}px  ${(body.length / 1024).toFixed(0)} KB`)
}
