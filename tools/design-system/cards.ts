import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { dumpDom } from './chrome.ts'

const SITE = join(import.meta.dir, '../../site')
const OUT = process.env.DS_OUT as string
const ONLY = (process.env.DS_CARDS ?? '').split(',').filter(Boolean)
const COMPONENTS = join(OUT, 'project/components')

// biome-ignore lint/suspicious/noExplicitAny: modules come in by path, typed as documentation only
type Any = any
const imp = (path: string): Promise<Any> => import(`${SITE}/${path}`)
const lucide: Any = await import(Bun.resolveSync('lucide', SITE))

const { themes, gate, fallback } = await imp('lib/builtin.ts')
const { marketplaces } = await imp('lib/marketplaces.ts')
const gallery = await imp('lib/gallery.ts')
const works = await imp('lib/works.ts')
const { artFor, placesFoundFor } = await imp('lib/key-art.ts')
const { CATEGORIES, categoriesFrom } = await imp('lib/categories.ts')
const { menuCovers, menuPlaces, menuWork, releaseUrl } = await imp('lib/menu.ts')
const { menuDocs } = await imp('lib/docs.ts')
const { inMode } = await imp('lib/themes.ts')
const { wearStyle } = await imp('lib/wear.ts')
const { gateMarks, gatePassed } = await imp('lib/gate.ts')
const { searchPalette } = await imp('lib/search-data.ts')
const { sceneLines, useOf } = await imp('lib/sessions.ts')
const { homeFeatures } = await imp('lib/home-features.ts')
const { builderData } = await imp('lib/builder-page.ts')
const { Icon } = await imp('lib/icons.tsx')
const { renderDoc } = await imp('lib/markdown.tsx')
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
  ...(await imp('components/home-features.tsx')),
  ...(await imp('components/mode-switch.tsx')),
  ...(await imp('components/nav-drawer.tsx')),
  ...(await imp('components/page-head.tsx')),
  ...(await imp('components/palette-parts.tsx')),
  ...(await imp('components/site-footer.tsx')),
  ...(await imp('components/site-header.tsx')),
  ...(await imp('components/site-menus.tsx')),
  ...(await imp('components/site-search.tsx')),
  ...(await imp('components/terminal-frame.tsx')),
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
const entries = works.workEntries(everyTheme, artFor, placesFoundFor)
const held = CATEGORIES.filter((category: Any) =>
  entries.some((entry: Any) => categoriesFrom(entry.places).includes(category.slug)),
)
const fallbackWork = entries.find((entry: Any) => entry.id === fallback.work?.id)
const facts = {
  ...known,
  menu: {
    places: menuPlaces(entries, held),
    markets: { ids: listings.map((shelf: Any) => shelf.id), covers: menuCovers(entries) },
    strips: works.leadsOf(themes).slice(0, 3).map(works.ansiStyle),
    inUse: fallbackWork ? menuWork(fallbackWork) : null,
    ...menuDocs(),
    release: { version: known.version, url: releaseUrl(gallery.REPO_URL, known.version) },
  },
}

const named = (name: string): Any => everyTheme.find((theme: Any) => theme.name === name)

const PILL = '<button type="button" data-search-open'

const searchView = (query: string, worn: string, only = 0): Any => {
  const asked = query.toLowerCase()

  let shelves = works
    .byWork(themes)
    .map((shelf: Any) => ({
      ...shelf,
      themes: shelf.themes.filter((theme: Any) => !asked || gallery.searchText(theme).includes(asked)),
    }))
    .filter((shelf: Any) => shelf.themes.length > 0)
  const mine = shelves.findIndex((shelf: Any) => shelf.themes.some((theme: Any) => theme.name === worn))

  if (!asked && mine > 0) shelves = [shelves[mine], ...shelves.slice(0, mine), ...shelves.slice(mine + 1)]

  return {
    query,
    state: 'done',
    shelves: only ? shelves.slice(0, only) : shelves,
    worn,
    arts: new Map(),
    others: [],
    found: [],
    markets: [],
    label: query,
    make: '',
    request: '',
  }
}

const lit = (html: string, value: string) =>
  html.replace(
    `data-slot="combobox-item" data-value="${value}"`,
    `data-slot="combobox-item" data-highlighted data-value="${value}"`,
  )

const expanded = (search: string, query: string) =>
  cut(search, '<search id="site-search-box"')
    .replace('<search id="site-search-box"', '<search id="site-search-box" data-expanded')
    .replace('data-slot="combobox-input"', `data-slot="combobox-input" value="${query}"`)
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
  workspace: await parts.MarketplaceWorkspace({ marketplace: null, palettes: themes, theme: miku, gate, facts }),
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

const unhidden = (html: string) => retag(html, (tag) => tag.replace(/ hidden(="")?(?=[ >])/, ''))

const icon = (node: string, cls?: string) => Icon({ node: lucide[node], class: cls })
const note = (text: string) => `<p class="mb-2 font-mono text-2xs text-muted-foreground">${text}</p>`
const row = (inner: string, gap = 12) =>
  `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:${gap}px">${inner}</div>`
const col = (inner: string, gap = 20) => `<div style="display:grid;gap:${gap}px;min-width:0">${inner}</div>`
const page = (inner: string) => `<div style="padding:24px">${inner}</div>`
const bleed = (label: string, inner: string) =>
  `<div><div style="padding:16px 24px 0">${note(label)}</div>${inner}</div>`
const cell = (label: string, inner: string) => `<div style="min-width:0">${note(label)}${inner}</div>`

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
          `<div class="relative isolate overflow-hidden rounded-xl" style="width:420px;height:96px;padding:14px">${picture}${row(`
            ${await B({ variant: 'glass', children: 'In use' })}
            ${await parts.MarketBadge({ builtin: false, variant: 'glass' })}
            ${await parts.MarketBadge({ builtin: true, variant: 'glass' })}
            ${await B({ variant: 'glass', class: 'px-2 py-0.75 font-mono text-2xs', children: 'Anime' })}
            ${await B({ variant: 'glass', children: 'Draft' })}`)}</div>`,
        )}
        ${cell(
          'tag, destructive (defined, no current use)',
          row(`
            ${await B({ variant: 'tag', children: 'tag' })}
            ${await B({ variant: 'destructive', children: 'destructive' })}`),
        )}`),
      )
    },
  },
  {
    name: 'Button',
    group: PRIMITIVES,
    body: async () => {
      const variants = [
        'default',
        'main',
        'outline',
        'muted',
        'raised',
        'glass',
        'ghost',
        'secondary',
        'destructive',
        'link',
      ]
      const sizes = ['xl', 'lg', 'md', 'default', 'sm', 'xs', 'chip']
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
            'lead xl (the landing; 640 to 1180px wide it turns background)',
            await LBtn({ variant: 'lead', size: 'xl', href: '#', children: `Browse Palettes${icon('ArrowRight')}` }),
          )}
          ${cell(
            'main md, glass icon-md (header)',
            row(`
              ${await LBtn({ variant: 'main', size: 'md', href: '#', children: 'Install' })}
              ${await Btn({ variant: 'glass', size: 'icon-md', 'aria-label': 'menu', children: icon('Equal', 'size-5') })}`),
          )}
          ${cell(
            'raised sm, outline icon-round',
            `<div data-setting="dark">${row(`${await parts.GitHubLink({ stars: repo.stars })}${await parts.ModeSwitch({})}`, 8)}</div>`,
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
      const drawer = await parts.NavDrawer({ menu: facts.menu, current: '/browse', stars: repo.stars, fixed: false })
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
    name: 'Combobox',
    group: PRIMITIVES,
    height: 720,
    body: async () => {
      const search = await parts.SiteSearch({})
      const popup = cut(search, 'id="site-search"')
      const rows = lit(await parts.SearchShelves({ view: searchView('kagamine', 'hatsune-miku') }), 'kagamine-rin')
      const foot = await parts.SearchFoot({
        href: `${gallery.BROWSE_PATH}?q=kagamine`,
        query: 'kagamine',
        trying: null,
      })
      const filled = fill(opened(popup), 'data-search-list', rows).replace('<div data-search-foot></div>', () => foot)

      return page(`<div style="display:grid;justify-items:end;gap:8px">
        <div style="width:520px;height:40px;display:flex;justify-content:flex-end">${expanded(search, 'kagamine')}</div>
        ${filled}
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
        ${cell('size="row" (a list that filters to nothing)', `<div class="rounded-xl border border-border">${await ui.Empty({ children: `No page matches ${await ui.EmptyFace({})}` })}</div>`)}
        ${cell(
          'size="block": EmptyTitle, a line, EmptyActions',
          `<div class="rounded-xl border border-border">${await ui.Empty({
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
          ${cell('size="md" shortcut="k" (workspace sidebar)', await field('md', 'Search your favorite work or palette!', 'k'))}
          ${cell('default, 40px, shortcut="k" (docs menu)', await field('default', 'Search docs', 'k'))}
          ${cell('size="lg" (a work’s cast search)', await field('lg', 'Find another character'))}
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
    body: async () => {
      const pill = cut(await parts.SiteSearch({}), PILL)

      return page(
        row(
          `
        ${cell('ShortcutKbd letter="k" (ctrl k off Apple’s platforms)', await ui.ShortcutKbd({ letter: 'k' }))}
        ${cell('on Apple’s platforms', await ui.Kbd({ children: '<span>⌘</span>k' }))}
        ${cell('at the end of the header’s search pill', `<div style="width:520px;display:flex">${pill}</div>`)}`,
          40,
        ),
      )
    },
  },
  {
    name: 'Popover',
    group: PRIMITIVES,
    body: async () => {
      const gatePanel = opened(cut(pages.workspace, 'data-gate-panel'))
      const slotsPanel = opened(cut(pages.workspace, 'data-slots-panel'))
      const chips = await parts.PaletteFacts({ theme: miku, gate })
      const [colors, contrast] = [
        cut(chips, 'popovertarget="workspace-slots"'),
        cut(chips, 'popovertarget="workspace-gate"'),
      ]
      const pressed = (html: string) => retag(html, (tag) => tag.replace(/^<button/, '<button data-popup-open'))
      const noteTable = renderDoc(
        '# Support\n\nA lede.\n\n| | Palette | Picture |\n|---|---|---|\n| Ghostty | ✓ | △ One picture for the whole app, set by the tab in front. |\n| Alacritty | ✓ | ✗ |\n',
        {
          resolve: (href: string) => href,
          verbs: [],
          theme: () => undefined,
          terminal: () => undefined,
          docIcon: () => undefined,
        },
      ).safeBody

      return page(`<div style="display:grid;grid-template-columns:repeat(2,max-content);gap:32px;align-items:start">
        ${cell('variant="panel" inset="padded", align="start"', col(`${row(pressed(contrast))}${gatePanel}`, 8))}
        ${cell('the same, for the colors', col(`${row(pressed(colors))}${slotsPanel}`, 8))}
        ${cell('variant="note", openOnHover: a support table’s △ and its note', col(`${row(pressed(cut(noteTable, 'data-open-on-hover')))}${opened(cut(noteTable, 'data-variant="note"'))}`, 8))}
        ${cell('the table it sits in', `<div style="width:420px">${cut(noteTable, 'data-slot="table"')}</div>`)}
      </div>`)
    },
  },
  {
    name: 'RadioGroup',
    group: PRIMITIVES,
    body: async () => {
      const def = cut(pages.builder, 'data-slot="radio-group" data-variant="default"')
      const tab = cut(pages.workspace, 'data-slot="radio-group" data-variant="tab"')
      const sort = cut(pages.markets, 'aria-label="sort"')
      const view = cut(pages.markets, 'aria-label="view"')
      const cast = ofWork('evangelion').slice(0, 3)
      const { paint } = await imp('lib/themes.ts')
      const fit = await ui.RadioGroup({
        variant: 'fit',
        label: 'terminal tabs',
        class: 'flex-none',
        children: (
          await Promise.all(
            cast.map((theme: Any, at: number) =>
              ui.RadioGroupItem({
                variant: 'fit',
                name: 'lead-tab',
                value: theme.name,
                checked: at === 0,
                children: `<i aria-hidden="true" class="size-1.5 flex-none rounded-full forced-color-adjust-none" style="background:${paint(theme, (shade: Any) => shade.cursor)}"></i><span translate="no">${theme.name}</span>`,
              }),
            ),
          )
        ).join(''),
      })
      const wear = await ui.RadioGroup({
        variant: 'wear',
        label: 'try a character',
        children: (
          await Promise.all(
            cast.map((theme: Any, at: number) =>
              ui.RadioGroupItem({
                variant: 'wear',
                name: 'lead-pill',
                value: theme.name,
                checked: at === 0,
                children: `<span style="${wearStyle(theme)}" class="contents"><i aria-hidden="true"></i><span translate="no">${theme.name}</span></span>`,
              }),
            ),
          )
        ).join(''),
      })
      const windowed = (inner: string) =>
        `<div class="rounded-xl bg-(--bg) p-2 text-(--fg)" style="${wearStyle(asuka)}">${inner}</div>`

      return page(
        col(`
        ${cell('default (builder: values in the list)', def)}
        ${cell('underline (browse: sort, view)', `<div style="display:flex;justify-content:flex-end;align-items:flex-end">${sort}${view.replace('class="', 'class="flex-none pl-6 ')}</div>`)}
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px">
          ${cell('tab (a window’s own palette: the workspace’s views)', windowed(`<div style="display:flex">${tab}</div>`))}
          ${cell('fit (the landing’s terminal tabs)', windowed(`<div style="display:flex">${fit}</div>`))}
        </div>
        ${cell('wear (the landing’s “try a character”)', `<div data-lead-pills style="max-width:640px">${wear}</div>`)}`),
      )
    },
  },
  {
    name: 'Tabs',
    group: PRIMITIVES,
    body: async () => {
      const track = cut(pages.builder, 'data-panels')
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
          ${cell('track (the builder’s sidebar head)', `<div class="flex h-12 items-center rounded-2xl border border-border bg-glass-panel px-2">${track}</div>`)}
          ${cell('track + TabsCount', `<div class="flex h-12 items-center rounded-2xl border border-border bg-glass-panel px-2">${counted}</div>`)}
        </div>`),
      )
    },
  },
  {
    name: 'ToggleGroup',
    group: PRIMITIVES,
    body: async () => {
      const chips = cut(pages.game, 'data-genre-filter').replace(
        'aria-pressed="false"',
        'aria-pressed="true" data-pressed',
      )
      const windowed = (inner: string, attrs = '') =>
        `<div ${attrs} class="inline-flex rounded-xl bg-(--bg) p-2 text-(--fg)" style="${wearStyle(asuka)}">${inner}</div>`

      return page(
        col(`
        <div style="display:grid;grid-template-columns:repeat(3,max-content);gap:32px">
          ${cell('WindowMode, following a dark page', `<div data-mode="dark">${windowed(await parts.WindowMode({}))}</div>`)}
          ${cell('WindowMode, its own mode (light)', windowed(await parts.WindowMode({}), 'data-window-mode="light"'))}
          ${cell('EditMode (builder)', windowed(await parts.EditMode({ made: 'dark', editing: 'dark' })))}
        </div>
        ${cell('a ChoiceRow’s tabs (runners)', `<div style="max-width:420px">${await parts.InitRow({})}</div>`)}
        ${cell('Toggle variant="chip", one pressed (browse’s genre filter)', chips)}
`),
      )
    },
  },

  {
    name: 'CastMembers',
    group: TTHEME,
    body: async () => {
      const holding = ofWork('evangelion')
        .slice(0, 2)
        .map((theme: Any) => ({
          name: theme.name,
          native: theme.character?.native?.[0] ?? null,
          picture: null,
          palette: theme.name,
        }))
      const asked = ((castFile.evangelion ?? Object.values(castFile)[0] ?? []) as Any[]).map((member) => ({
        ...member,
        picture: null,
        palette: null,
      }))
      const found = await parts.CastFound({
        cast: [...holding, ...asked],
        query: 'shinji',
        work: 'Evangelion',
        lang: 'ja',
      })
      const none = await parts.CastFound({ cast: [], query: 'kaji', work: 'Evangelion', lang: 'ja' })

      return page(
        col(`
        ${cell('CastSearch', await parts.CastSearch({ id: 'evangelion', work: 'Evangelion', lang: 'ja' }))}
        ${cell('CastFound: palettes held (pressable), then Member links', found)}
        ${cell('CastFound, nothing found', none)}`),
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
          ${cell('class="bg-card" on a card', `<div class="rounded-2xl border bg-muted/65 p-4">${await parts.CommandRow({ command: 'npx ttheme init', class: 'bg-card' })}</div>`)}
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
          ${cell('in the header’s search pill', `<div style="width:520px;display:flex">${cut(await parts.SiteSearch({}), PILL)}</div>`)}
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
      const marks = async (size: string) =>
        row(
          (
            await Promise.all(
              names.flatMap((name) =>
                [false, true].map((on) => parts.TabMark({ colors: parts.markColors(named(name)), on, size })),
              ),
            )
          ).join(''),
          14,
        )
      const tabs = await parts.WindowTabs({ tabs: names.map((name, id) => ({ id, theme: named(name) })), active: 1 })
      const ticks = await parts.TileTicks({ colors: names.map((name) => parts.markColors(named(name))[1]), at: 1 })

      return page(`<div style="display:grid;grid-template-columns:300px 1fr;gap:40px;align-items:start">
        ${col(`
          ${cell('TabMark colors={markColors(theme)}: off, then on', await marks('tab'))}
          ${cell('size="fit": the landing window’s tabs', await marks('fit'))}
          ${cell('size="pick": a character pill or card', await marks('pick'))}
        `)}
        ${col(`
          ${cell('WindowTabs: the tab in use smiles', `<div style="width:520px">${tabs}</div>`)}
          ${cell('TabMouth: a Browse tile’s ticks, one per palette', `<div class="flex w-40 items-end gap-1">${ticks}</div>`)}
        `)}
      </div>`)
    },
  },
  {
    name: 'GateList',
    group: TTHEME,
    body: async () => {
      const community = marketplaces[0].palettes.map((theme: Any) => inMode(theme, 'light'))
      const other = community.find((theme: Any) => theme.gate.some(Number.isNaN)) ?? community[0]
      const panel = async (theme: Any, where: boolean) =>
        `<div class="grid gap-3 rounded-xl border border-border bg-popover p-4 shadow-lg" style="width:400px">
          ${await parts.ChecksHead({ summary: `${theme.name} passes ${gatePassed(theme, gate)} of ${gate.length}${where ? ', which only advise' : ''}` })}
          ${await parts.GateList({ theme, gate })}
        </div>`
      const shown = inMode(miku, 'dark')

      return page(`<div style="display:grid;grid-template-columns:repeat(2,max-content);gap:32px;align-items:start">
        ${cell(`built-in: ${shown.name}, dark`, col(`${row(await parts.GateButton({ marks: gateMarks(shown, gate) }))}${await panel(shown, false)}`, 8))}
        ${cell(`community: ${other.id}, light`, col(`${row(await parts.GateButton({ marks: gateMarks(other, gate) }))}${await panel(other, true)}`, 8))}
        ${cell('a draft that fails two checks', row(await parts.GateButton({ marks: gate.map((_: unknown, index: number) => index !== 1 && index !== 5) })))}
      </div>`)
    },
  },
  {
    name: 'Lockup',
    group: TTHEME,
    body: async () => {
      const header = await parts.SiteHeader({ current: '/', facts })
      const fixed = await parts.SiteHeader({ current: '/', facts, fixed: true })
      const footer = await parts.SiteFooter({ facts })
      const mark = (await imp('components/mark.tsx')).Mark
      const lockup = (html: string) => cut(html, 'data-slot="lockup"')

      return page(
        col(`
        <div style="display:flex;gap:48px;align-items:end;flex-wrap:wrap">
          ${cell('text-display-md (header, footer)', row(lockup(header) + lockup(footer), 24))}
          ${cell('text-display-sm (fixed header)', lockup(fixed))}
          ${cell('Mark alone, at 64px', `<span style="display:inline-flex;font-size:64px">${await mark()}</span>`)}
        </div>
        ${cell('the footer’s mega Wordmark (leading 0.85), in --bg on --cu', `<div class="overflow-hidden rounded-xl" style="background:var(--cu);color:var(--bg);height:150px">${cut(footer, 'data-footer-mega')}</div>`)}`),
      )
    },
  },
  {
    name: 'MarketShelf',
    group: TTHEME,
    body: async () => {
      const shelf = cut(pages.markets, `<section data-shelf="${listings[0].id}"`)
      const covers = [1, 2].map((at) => cut(pages.markets, 'data-size="cover"', at))

      return `<div style="padding:24px 20px">${col(
        `
        ${cell('MarketShelf (view: Shelves)', shelf)}
        ${cell('MarketCover and PublishCover (view: Covers)', `<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18.75rem),1fr))] gap-5">${covers.join('')}</div>`)}`,
        28,
      )}</div>`
    },
  },
  {
    name: 'MeltCard',
    group: TTHEME,
    body: async () => {
      const vocaloid = entries.find((entry: Any) => entry.id === 'vocaloid')
      const evangelion = entries.find((entry: Any) => entry.id === 'evangelion')
      const tile = async (entry: Any) =>
        parts.WorkThumb({
          href: entry.path,
          name: entry.name,
          native: entry.native,
          lang: entry.lang,
          count: entry.palettes,
          art: null,
          facets: entry.facets,
          look: entry.look,
          focus: entry.focus,
          sizes: '240px',
        })
      const shelf = cut(
        await parts.SearchShelves({ view: searchView('evangelion', 'ayanami-rei', 1) }),
        'data-slot="melt-card"',
      )

      const features = homeFeatures(themes, listings, artFor)

      return page(
        col(`
        <div style="display:grid;grid-template-columns:300px 300px;gap:20px;align-items:stretch">
          ${cell('feature: InUseCard', await parts.InUseCard({ work: facts.menu.inUse, href: '#' }))}
          ${cell('feature: BuilderCard (stripes)', await parts.BuilderCard({}))}
        </div>
        <div style="display:grid;grid-template-columns:240px 240px 392px;gap:20px;align-items:start">
          ${cell('tile: WorkThumb', await tile(vocaloid))}
          ${cell('tile: WorkThumb', await tile(evangelion))}
          ${cell('shelf: a work in the header’s search', shelf)}
        </div>
        ${cell(
          'panel: the landing’s feature cards (CommunityCard, MakeCard, FreeCard)',
          `<feature-cards class="grid auto-rows-[16.75rem] grid-cols-3 gap-4 max-[960px]:grid-cols-2 max-[640px]:grid-rows-[23.25rem_16.75rem_16.75rem_8.5rem] max-[640px]:gap-3">${await parts.CommunityCard({ community: features.community })}${await parts.MakeCard({})}${await parts.FreeCard({})}</feature-cards>`,
        )}`),
      )
    },
  },
  {
    name: 'NavDrawer',
    group: TTHEME,
    height: 824,
    body: async () => {
      const drawer = await parts.NavDrawer({ menu: facts.menu, current: '/browse', stars: repo.stars, fixed: false })
      const sheet = opened(drawer, 'position:relative;height:752px')
      const unfoldNth = (html: string, nth: number) => {
        const section = cut(html, '<details data-slot="collapsible"', nth)

        return html.replace(section, () => unfolded(section))
      }

      return `<div data-setting="system" style="display:flex;gap:24px;padding:24px">
        ${cell('Browse open', `<div class="overflow-hidden rounded-2xl border border-border" style="width:390px;height:752px">${unfoldNth(sheet, 0)}</div>`)}
        ${cell('Docs open', `<div class="overflow-hidden rounded-2xl border border-border" style="width:390px;height:752px">${unfoldNth(sheet, 2)}</div>`)}
      </div>`
    },
  },
  {
    name: 'DocsNotice',
    group: TTHEME,
    body: async () =>
      page(
        col(`
        ${cell('DocsNotice over a page’s head, inside the docs’ page card', `<div class="grid gap-6 rounded-3xl border border-border bg-card p-8 shadow-md">${await parts.DocsNotice({ path: '/docs/guide/use' })}${await parts.PageHead({ trail: [{ label: 'Guide', safeIcon: icon('Signpost', 'size-3.5') }], title: 'How to Use ttheme', safeLede: 'Try palettes on, pin them to folders, switch light and dark and add pictures.' })}</div>`)}`),
      ),
  },
  {
    name: 'PageHead',
    group: TTHEME,
    body: async () =>
      page(
        col(`
        ${cell('PageHead with a trail (docs: the group, with its icon)', await parts.PageHead({ trail: [{ label: 'Reference', safeIcon: icon('Library', 'size-3.5') }], title: 'Terminal Support', safeLede: 'What each terminal shows, and what it cannot.' }))}
        ${cell('PageHead alone (Credits, the 404s)', await parts.PageHead({ title: 'Credits', safeLede: 'Where the pictures on this site come from.' }))}
        ${cell('Crumbs with links (a work’s page)', await parts.Crumbs({ trail: [{ label: 'Browse', href: '#' }, { label: 'Works' }] }))}`),
      ),
  },
  {
    name: 'SectionLabel',
    group: TTHEME,
    body: async () => {
      const about = unhidden(cut(pages.builder, 'data-panel-body="about"'))
      const labels = [
        ['FileCode', 'File'],
        ['Sparkles', 'Mark'],
        ['Blend', 'Modes'],
        ['List', 'Sources'],
        ['Image', 'Pictures'],
        ['Link', 'Share link'],
      ]

      return page(`<div style="display:grid;grid-template-columns:200px 340px;gap:40px;align-items:start">
        ${cell('SectionLabel', `<div class="grid">${(await Promise.all(labels.map(([node, text]) => parts.SectionLabel({ icon: icon(node as string), children: text })))).join('<br>')}</div>`)}
        ${cell('over the builder’s About panel', `<div class="overflow-hidden rounded-2xl border border-border bg-glass-panel">${about}</div>`)}
      </div>`)
    },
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
      const menu = opened(cut(top, 'id="menu-browse"'))
      const chevronOpen = top.replace(
        /(popovertarget="menu-browse"[^>]*?)data-menu-trigger/,
        '$1data-menu-trigger data-popup-open',
      )

      return `<div data-setting="system">${col(
        `
        ${bleed('top of the page, current /browse, the Browse menu open', `${chevronOpen}<div style="padding:8px 20px 0">${menu}</div>`)}
        ${bleed('fixed (workspace, builder)', fixed)}
        ${bleed('a row under 792px (a phone, 390px)', `<div class="overflow-hidden rounded-2xl border border-border" style="width:390px;margin:0 24px 24px">${await parts.SiteHeader({ current: '/', facts })}</div>`)}`,
        8,
      )}</div>`
    },
  },
  {
    name: 'SiteSearch',
    group: TTHEME,
    height: 800,
    body: async () => {
      const search = await parts.SiteSearch({})
      const popup = cut(search, 'id="site-search"')
      const view = searchView('', 'hatsune-miku', 2)
      const rows = lit(await parts.SearchShelves({ view }), 'kagamine-len')
      const foot = await parts.SearchFoot({ href: gallery.BROWSE_PATH, query: '', trying: named('kagamine-len') })
      const filled = fill(opened(popup), 'data-search-list', rows).replace('<div data-search-foot></div>', () => foot)
      const drawer = await parts.NavDrawer({ menu: facts.menu, current: '/browse', stars: repo.stars, fixed: false })
      const loading = await parts.SearchShelves({ view: { ...view, state: 'loading' } })

      return page(`<div data-setting="dark" style="display:grid;grid-template-columns:340px 1fr;gap:40px;align-items:start">
        ${col(`
          ${cell('in the drawer (WornLabel large)', `<div style="width:340px">${cut(drawer, '<button type="button" data-drawer-search')}</div>`)}
          ${cell('loading', `<div style="width:340px" class="rounded-3xl border border-border bg-glass-panel p-2 shadow-lg">${loading}</div>`)}
        `)}
        <div style="display:grid;justify-items:end;gap:8px">
          ${note('closed: the worn palette, the search’s call, ⌘K, as wide as the panel')}
          <div style="width:520px;display:flex">${cut(search, PILL)}</div>
          ${note('open, trying a palette on: the foot holds its ttheme use to copy')}
          <div style="width:520px;height:40px;display:flex;justify-content:flex-end">${expanded(search, '')}</div>
          ${filled}
        </div>
      </div>`)
    },
  },
  {
    name: 'SwatchGrid',
    group: TTHEME,
    body: async () => {
      const copied = (await parts.SwatchGrid({ theme: inMode(asuka, 'dark') })).replace(
        'data-copy-hold="1200"',
        'data-copy-hold="1200" data-copied',
      )

      return page(`<div style="display:grid;grid-template-columns:repeat(2,400px);gap:32px;align-items:start">
        ${cell(`SwatchGrid: ${miku.name}, light`, `<div class="grid gap-3 rounded-xl border border-border bg-popover p-4 shadow-lg">${lightView(await parts.SlotsPanel({ theme: inMode(miku, 'light') }))}</div>`)}
        ${cell(`${asuka.name}, dark, bg just copied`, copied)}
      </div>`)
    },
  },
  {
    name: 'TerminalFrame',
    group: TTHEME,
    body: async () => {
      const screen = (scene: string, theme: Any) =>
        parts.TerminalScreen({ lines: sceneLines(scene, useOf(theme)), class: 'px-5 pt-3 pb-4 text-code' })
      const tabs = cut(pages.workspace, 'data-slot="radio-group" data-variant="tab"')

      return page(`<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:start">
        ${cell(
          'title, raised; the page’s palette',
          await parts.TerminalFrame({ title: '~/dotfiles', raised: true, children: await screen('shell', miku) }),
        )}
        ${cell(
          'tabs + mode; another palette (wearStyle)',
          `<div data-mode="dark">${await parts.TerminalFrame({ style: wearStyle(asuka), tabs, mode: true, raised: true, children: await screen('git', asuka) })}</div>`,
        )}
        ${cell(
          'roomy; the test scene',
          await parts.TerminalFrame({
            style: wearStyle(rei),
            title: 'bun test',
            roomy: true,
            children: await screen('test', rei),
          }),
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
          count: entry.palettes,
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
        'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13.75rem),1fr))] gap-4 max-sm:grid-cols-2 max-sm:gap-2.5'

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
  const rel = (path: string) => relative(dir, join(OUT, 'project', path))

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
