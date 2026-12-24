import { CREDITS_PATH } from '@/lib/art'
import { personOf } from '@/lib/cast'
import { categoriesFrom, type Category, categoryPath, placesLabel } from '@/lib/categories'
import { DOC_PAGES, DOCS_HOME } from '@/lib/docs'
import { BROWSE_PATH, marketplacePath, MARKETPLACES_PATH, palettePath, palettesPath, type Shelf } from '@/lib/gallery'
import { gatePassed } from '@/lib/gate'
import { STICKER_CREDITS, type StickerCredit } from '@/lib/lead-cast'
import { factsOf, type Upper, worksIn } from '@/lib/lineage'
import { homeMarkdown, llmsText, pageMarkdown, twin } from '@/lib/llms'
import type { Heading } from '@/lib/markdown'
import { FOOT_LOGO, PICTURE_SOURCES } from '@/lib/picture-sources'
import { AGENT_SEARCH, ORIGIN } from '@/lib/seo'
import { addCommand, type GateRule, inMode, type Shade, shades, type Theme } from '@/lib/themes'
import {
  browseCategoryMeta,
  browseMeta,
  builderMeta,
  creditsMeta,
  marketplacesMeta,
  paletteMeta,
  siteMeta,
  workMeta,
} from '@/lib/titles'
import { capitalize, plural } from '@/lib/utils'
import type { WorkPage } from '@/lib/work-page'
import { byWork, type WorkEntry, workPath } from '@/lib/works'

export interface Copy {
  path: string
  title: string
  names: string
  description: string
  text: string
  words: string | null
  toc: readonly Heading[]
}

export interface Pages {
  entries: readonly WorkEntry[]
  works: ReadonlyMap<string, WorkPage>
  shelves: readonly Shelf[]
  categories: readonly Category[]
  gate: GateRule[]
}

function link(text: string, path: string): string {
  return `[${text}](${twin(path)})`
}

function list(rows: readonly string[]): string {
  return rows.map((row) => `- ${row}`).join('\n')
}

function written(title: string, parts: readonly (string | null)[]): string {
  return `${[`# ${title}`, ...parts.filter((part) => part !== null)].join('\n\n')}\n`
}

function colorsOf(name: string, shade: Shade): string {
  const slots = [
    `background \`${shade.background}\``,
    `text \`${shade.foreground}\``,
    `cursor \`${shade.cursor}\``,
    `selection \`${shade.selectionBackground}\``,
    `ANSI 0–15 ${shade.ansi.map((color) => `\`${color}\``).join(' ')}`,
  ]

  return `${name}: ${slots.join(', ')}`
}

function checksOf(theme: Theme, gate: GateRule[]): string {
  const dark = gatePassed(inMode(theme, 'dark'), gate)
  const light = gatePassed(inMode(theme, 'light'), gate)

  return dark === gate.length && light === gate.length
    ? 'It passes every contrast check in dark and in light.'
    : `Of ${gate.length} contrast checks it passes ${dark} in dark and ${light} in light.`
}

function nativeOf(native: string | null): string {
  return native ? ` (${native})` : ''
}

function paletteCopy(theme: Theme, gate: GateRule[]): Copy {
  const { name, marketplace, work, also, character } = theme
  const { dark, light } = shades(theme)
  const works = [work, ...also].filter((one) => one !== null)
  const from = works.map((one) => `${link(one.name, workPath(one.id))}${nativeOf(one.native)}`)
  const person = work && character ? personOf(work.id, character.id) : null
  const native = character?.native[0] ?? null
  const of = person ? ` of ${person}${nativeOf(native)}` : native ? ` of ${native}` : ''

  return {
    path: palettePath(theme),
    title: name,
    names: [person ?? '', ...(character?.native ?? [])].join('\n'),
    description: paletteMeta(theme).description,
    text: written(name, [
      `A terminal palette${of}${from.length > 0 ? ` from ${from.join(' and ')}` : ''}, in the ${link(marketplace, marketplacePath(marketplace))} marketplace. ${checksOf(theme, gate)}`,
      `\`\`\`sh\n${addCommand(theme)}\nttheme use ${name}\n\`\`\``,
      list([colorsOf('Dark', dark), colorsOf('Light', light)]),
    ]),
    words: ['terminal palette colors', ...works.flatMap((one) => [one.name, one.native ?? ''])].join('\n'),
    toc: [],
  }
}

function workCopy({ work, cast, markets, places, lineage }: WorkPage, works: Pages['works']): Copy {
  const themes = markets.flatMap((market) => market.palettes)
  const persons = new Map(cast.map((slot) => [slot.id, slot.native]))

  const rows = themes.map((theme) => {
    const person = theme.character && persons.get(theme.character.id)

    return `${link(theme.name, palettePath(theme))}: ${person ? `${person}, ` : ''}\`${addCommand(theme)}\``
  })

  const linked = ({ id, name }: Upper) =>
    works.has(id) ? link(name, workPath(id)) : `[${name}](${ORIGIN}${workPath(id)})`

  const branches = lineage.branches.map((branch) => {
    const facts = factsOf(branch)
    const name = branch.id === null ? branch.name : linked({ id: branch.id, name: branch.name })

    return facts ? `${name}: ${facts}` : name
  })

  const names = themes.flatMap(({ name, character }) => [
    name,
    ...(character ? [persons.get(character.id) ?? '', ...character.native] : []),
  ])

  return {
    path: workPath(work.id),
    title: work.name,
    names: [work.id, work.native ?? ''].join('\n'),
    description: workMeta(work, themes, markets.length).description,
    text: written(work.name, [
      capitalize([work.native, placesLabel(places)].filter(Boolean).join(', ')) || null,
      lineage.above.length > 0 ? `Part of ${lineage.above.map(linked).join(' / ')}` : null,
      `${plural(themes.length, 'palette')} from ${markets.map(({ shelf }) => link(shelf.id, marketplacePath(shelf.id))).join(' and ')}:`,
      list(rows),
      worksIn(lineage) > 1 ? `Works (${worksIn(lineage)}):` : null,
      worksIn(lineage) > 1 ? list(branches) : null,
    ]),
    words: ['terminal palettes', ...names, ...lineage.branches.map((branch) => branch.name)].join('\n'),
    toc: [],
  }
}

function marketplaceCopy(shelf: Shelf): Copy {
  const works = byWork(shelf.palettes)

  const facts = list([
    shelf.add ? `Add it: \`ttheme marketplace add ${shelf.add}\`` : 'It comes with ttheme.',
    `Repository: ${shelf.url}`,
    `Every palette as JSON: ${ORIGIN}${palettesPath(shelf.id)}`,
  ])

  return {
    path: marketplacePath(shelf.id),
    title: shelf.id,
    names: 'marketplace',
    description: shelf.about,
    text: written(shelf.id, [
      shelf.about,
      facts,
      `${plural(shelf.palettes.length, 'palette')}, work by work:`,
      list(
        works.map(({ work, themes }) => {
          const names = themes.map((theme) => theme.name).join(', ')

          return work ? `${link(work.name, workPath(work.id))}: ${names}` : `Originals: ${names}`
        }),
      ),
    ]),
    words: [shelf.about, facts].join('\n'),
    toc: [],
  }
}

function browseCopy(
  path: string,
  title: string,
  { description }: ReturnType<typeof browseMeta>,
  entries: readonly WorkEntry[],
): Copy {
  const rows = entries.map((entry) =>
    [
      `${link(entry.name, entry.path)}${nativeOf(entry.native)}`,
      [plural(entry.palettes, 'palette'), placesLabel(entry.places)].filter(Boolean).join(', '),
    ].join(': '),
  )

  return {
    path,
    title,
    names: '',
    description,
    text: written(title, [description, list(rows)]),
    words: description,
    toc: [],
  }
}

function marketplacesCopy(shelves: readonly Shelf[]): Copy {
  const { description } = marketplacesMeta()
  const title = 'Browse Marketplaces'

  const rows = shelves.map((shelf) => {
    const facts = [
      plural(shelf.palettes.length, 'palette'),
      shelf.add ? `\`ttheme marketplace add ${shelf.add}\`` : 'comes with ttheme',
    ]

    return `${link(shelf.id, marketplacePath(shelf.id))} (${facts.join(', ')}): ${shelf.about}`
  })

  return {
    path: MARKETPLACES_PATH,
    title,
    names: '',
    description,
    text: written(title, [
      description,
      list(rows),
      `${link('Publish a Marketplace', '/docs/guide/make#publish-a-marketplace')} says how to add yours.`,
    ]),
    words: description,
    toc: [],
  }
}

function builderCopy(): Copy {
  const { description } = builderMeta()

  return {
    path: '/builder',
    title: 'Builder',
    names: '',
    description,
    text: written('Builder', [
      description,
      `The builder runs in a browser, at ${ORIGIN}/builder. A picture dropped on it, pasted or chosen becomes a palette of its colors: a main color, the others beside it and a mood. The picture is read in the browser, never sent.`,
      `${link('Make a Palette', '/docs/guide/make')} says how, and how to do it from a terminal.`,
    ]),
    words: description,
    toc: [],
  }
}

function stickerRow(credit: StickerCredit): string {
  const artist = [credit.artist, `[${credit.handle}](${credit.profile})`].filter(Boolean).join(' ')

  return [
    `${credit.who}: ${artist}`,
    ...(credit.post ? [`[original post](${credit.post})`] : []),
    ...(credit.license ? [`[${credit.license.terms}](${credit.license.url})`] : []),
    ...(credit.after ? [`after the ${credit.after.work} cover`] : []),
    ...(credit.fanWork ? [`a fan work of ${credit.fanWork.work} ${credit.fanWork.notice}`] : []),
  ].join(', ')
}

function creditsCopy(): Copy {
  const { description } = creditsMeta()

  return {
    path: CREDITS_PATH,
    title: 'Credits',
    names: '',
    description,
    text: written('Credits', [
      "Where the pictures on this site come from. Each one is shown from its source's own servers, and ttheme keeps none of them but the landing's stickers and the terminals' logos.",
      list(
        PICTURE_SOURCES.map(({ name, home, what, notice }) =>
          [`[${name}](${home}): ${what}`, ...(notice ? [notice] : [])].join(' '),
        ),
      ),
      "The landing's stickers are cut out of these pictures and kept with the site:",
      list(STICKER_CREDITS.map(stickerRow)),
      `foot's logo is by Lennard Hofmann, after a footprint drawing on freesvg.org, from [foot's repository](${FOOT_LOGO}), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`,
    ]),
    words: null,
    toc: [],
  }
}

function homeCopy(): Copy {
  const { description } = siteMeta()

  return { path: '/', title: 'ttheme', names: 'ttheme.dev', description, text: llmsText(), words: description, toc: [] }
}

function docsCopies(): Copy[] {
  return [
    { page: DOCS_HOME, text: homeMarkdown() },
    ...DOC_PAGES.map((page) => ({ page, text: pageMarkdown(page) })),
  ].map(({ page: { path, title, description, toc }, text }) => ({
    path,
    title,
    names: '',
    description,
    text,
    words: null,
    toc,
  }))
}

export function copiesOf({ entries, works, shelves, categories, gate }: Pages): Copy[] {
  return [
    homeCopy(),
    ...docsCopies(),
    browseCopy(BROWSE_PATH, 'Browse Works', browseMeta(), entries),
    ...categories.map(({ slug, label }) =>
      browseCopy(
        categoryPath(slug),
        capitalize(label),
        browseCategoryMeta(label),
        entries.filter((entry) => categoriesFrom(entry.places).includes(slug)),
      ),
    ),
    marketplacesCopy(shelves),
    builderCopy(),
    creditsCopy(),
    ...shelves.map(marketplaceCopy),
    ...[...works.values()].map((page) => workCopy(page, works)),
    ...shelves.flatMap((shelf) => shelf.palettes.map((theme) => paletteCopy(theme, gate))),
  ]
}

export function copyText({ path, title, description, text }: Copy, changed: string | null): string {
  return [
    '---',
    `title: ${JSON.stringify(title)}`,
    `description: ${JSON.stringify(description)}`,
    `url: ${ORIGIN}${path}`,
    ...(changed ? [`updated: ${changed}`] : []),
    'agent:',
    ...AGENT_SEARCH.map(([name, value]) => `  ${name}: ${JSON.stringify(value)}`),
    '---',
    '',
    text,
  ].join('\n')
}
