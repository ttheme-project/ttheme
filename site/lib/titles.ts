import type { FoundWork } from '@/lib/found'
import { addCommand, type Marketplace, type Theme, type WorkRef } from '@/lib/themes'
import { capitalize } from '@/lib/utils'
import type { Neighbor } from '@/lib/works'
import { TERMINALS } from '../../src/core/terminals.ts'

interface Meta {
  title: string
  description: string
}

const NAMES = TERMINALS.map((terminal) => terminal.name)

const WORKS_IN = `${NAMES.slice(0, -1).join(', ')} and ${NAMES.at(-1) ?? ''}`

export function siteMeta(): Meta {
  return {
    title: 'ttheme — character color themes for your terminal',
    description: `Character color palettes for your terminal. Works in ${WORKS_IN}.`,
  }
}

export function builderMeta(): Meta {
  return {
    title: 'Builder — make a terminal palette of your own | ttheme',
    description:
      'Start from a picture of a character or from a few seeds, tune twenty terminal colors against the contrast checks, in dark and light, then take the palette as a .toml file, a share link or a marketplace of your own.',
  }
}

export function docsMeta(): Meta {
  return {
    title: 'Docs — install, use and make terminal palettes | ttheme',
    description:
      'How to install ttheme and use a palette per tab, pin it to a project, keep presets, check contrast, add pictures, and share palettes as links and marketplaces.',
  }
}

export function docMeta(title: string, group: string, description: string): Meta {
  return {
    title: `${title} — ${group} | ttheme Docs`,
    description,
  }
}

export function creditsMeta(): Meta {
  return {
    title: 'Credits — where the pictures come from | ttheme',
    description:
      'Where the key art, the character pictures and the stickers on ttheme.dev come from, and the artists who drew them.',
  }
}

export function browseMeta(): Meta {
  return {
    title: 'Browse works — terminal themes of your favorite characters | ttheme',
    description: 'Every anime, game and series with a ttheme palette, built in or from a community marketplace.',
  }
}

export function browseCategoryMeta(label: string): Meta {
  return {
    title: `${capitalize(label)} terminal themes — browse works | ttheme`,
    description: `Every ${label} work with a ttheme palette, built in or from a community marketplace.`,
  }
}

export function marketplacesMeta(): Meta {
  return {
    title: 'Browse marketplaces — built-in and community terminal themes | ttheme',
    description: 'The palettes built into ttheme and the marketplaces anyone publishes from a GitHub repository.',
  }
}

export function marketplaceMeta(marketplace: Marketplace | null): Meta {
  if (!marketplace)
    return {
      title: 'Built-in marketplace — character terminal themes | ttheme',
      description: 'The terminal color schemes that come with ttheme, one for each character.',
    }

  return {
    title: `${marketplace.id} — terminal themes | ttheme`,
    description: `${marketplace.about} — color schemes for your terminal. Add it with ttheme marketplace add ${marketplace.add}.`,
  }
}

export function workMeta(work: WorkRef, palettes: readonly Theme[], marketplaces: number): Meta {
  const names = [...new Set(palettes.map((theme) => theme.name))]

  return {
    title: `${work.name} terminal themes | ttheme`,
    description: `${work.name}${work.native ? ` (${work.native})` : ''} color schemes for your terminal: ${some(names, 6)} — ${palettes.length} ${palettes.length === 1 ? 'palette' : 'palettes'} from ${marketplaces} ${marketplaces === 1 ? 'marketplace' : 'marketplaces'}.`,
  }
}

export function openingMeta(): Meta {
  return {
    title: 'Opening a work | ttheme',
    description: 'Looking up a work no marketplace has a palette of yet.',
  }
}

export function foundMeta(work: FoundWork, near: readonly Neighbor[]): Meta {
  const names = near.flatMap(({ palettes }) => palettes.map((theme) => theme.name))
  const called = `${work.name}${work.native ? ` (${work.native})` : ''}`

  return {
    title: `${work.name} terminal themes | ttheme`,
    description:
      names.length > 0
        ? `${called} color schemes for your terminal, from ${near.map(({ name }) => name).join(', ')}: ${some(names, 6)}.`
        : `${called} has no ttheme palettes yet: ask for one, or make it yourself.`,
  }
}

export function paletteMeta(theme: Theme): Meta {
  const { name, work, background, foreground } = theme

  return {
    title: `${name} terminal theme${work ? ` — ${work.name}` : ''} | ttheme`,
    description: `${name} — ${work ? `${work.name} ` : ''}color scheme for your terminal: ${background} background, ${foreground} text, 16 ANSI colors. Install with ${addCommand(theme)}.`,
  }
}

function some(names: readonly string[], most: number): string {
  return names.length <= most
    ? names.join(', ')
    : `${names.slice(0, most - 1).join(', ')} and ${names.length - most + 1} more`
}

export function sharedMeta(palettes: readonly Theme[]): Meta {
  const [first] = palettes

  if (first && palettes.length === 1) {
    const { name, background, foreground } = first

    return {
      title: `${name} — shared terminal theme | ttheme`,
      description: `${name} — a color scheme someone shared: ${background} background, ${foreground} text, 16 ANSI colors. Add it with ttheme add and this link.`,
    }
  }

  const names = palettes.map((theme) => theme.name)

  return {
    title: `${some(names, 3)} — ${names.length} shared terminal themes | ttheme`,
    description: `${names.length} color schemes someone shared: ${some(names, 8)}. Add them all with ttheme add and this link.`,
  }
}
