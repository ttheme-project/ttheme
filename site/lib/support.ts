import type { Heading } from '@/lib/markdown'
import { type Feature, type Support, TERMINALS } from '../../src/core/terminals.ts'

type SupportedTerminal = (typeof TERMINALS)[number]

interface FeatureName {
  id: Feature
  name: string
  short: readonly [string, string?]
  about: string
}

export interface SupportGroup {
  id: string
  title: string
  features: readonly FeatureName[]
  terminals: readonly SupportedTerminal[]
}

export const SUPPORT_LABELS: Record<Support['mark'], string> = {
  '✓': 'Supported',
  '△': 'Partly supported',
  '✗': 'Not supported',
}

const FEATURES: readonly FeatureName[] = [
  { id: 'palette', name: 'Palette', short: ['Palette'], about: 'In every new tab' },
  { id: 'palettePerTab', name: 'Palette per tab', short: ['Palette', 'per tab'], about: 'One for each tab' },
  { id: 'picture', name: 'Picture', short: ['Picture'], about: 'Behind the text' },
  { id: 'picturePerTab', name: 'Picture per tab', short: ['Picture', 'per tab'], about: 'One for each tab' },
  { id: 'systemMode', name: 'System mode', short: ['System', 'mode'], about: 'Light and dark' },
]

const RANK: Record<Support['mark'], number> = { '✓': 0, '△': 1, '✗': 2 }

function rankOf(terminal: SupportedTerminal): number {
  return FEATURES.reduce((sum, feature) => sum + RANK[terminal.support[feature.id].mark], 0)
}

function groupOf(id: string, title: string, terminals: readonly SupportedTerminal[]): SupportGroup {
  return {
    id,
    title,
    features: FEATURES.filter((feature) => terminals.some((terminal) => terminal.support[feature.id].mark !== '✗')),
    terminals: terminals.toSorted(
      (a, b) => rankOf(a) - rankOf(b) || a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
    ),
  }
}

function drawsPictures(terminal: SupportedTerminal): boolean {
  return terminal.support.picture.mark !== '✗'
}

export const SUPPORT_GROUPS: readonly SupportGroup[] = [
  groupOf('palettes-and-pictures', 'Palettes and pictures', TERMINALS.filter(drawsPictures)),
  groupOf(
    'palettes-only',
    'Palettes only',
    TERMINALS.filter((terminal) => !drawsPictures(terminal)),
  ),
]

export const SUPPORT_TOC: Heading[] = SUPPORT_GROUPS.map((group) => ({ depth: 2, id: group.id, text: group.title }))

function sinceText(name: string, support: Support): string | undefined {
  if (support.mark === '✗' || !support.from) return undefined

  return support.mark === '✓' ? `Needs ${name} ${support.from} or later.` : `Limited since ${name} ${support.from}.`
}

export function noteOf(name: string, support: Support): string | undefined {
  if (support.mark === '✗') return undefined
  const note = [sinceText(name, support), support.note].filter((part) => part !== undefined).join(' ')

  return note || undefined
}

export const SUPPORT_MARKS = (Object.keys(SUPPORT_LABELS) as Support['mark'][]).filter((mark) =>
  SUPPORT_GROUPS.some((group) =>
    group.features.some((feature) => group.terminals.some((terminal) => terminal.support[feature.id].mark === mark)),
  ),
)

function cellText(name: string, support: Support): string {
  return [support.mark, noteOf(name, support)].filter((part) => part !== undefined).join(' ')
}

export function supportText(): string[] {
  return SUPPORT_GROUPS.flatMap((group) => [
    `## ${group.title}`,
    [
      `| | ${group.features.map((feature) => feature.name).join(' | ')} |`,
      `|---|${group.features.map(() => '---|').join('')}`,
      ...group.terminals.map(
        (terminal) =>
          `| ${terminal.name} | ${group.features.map((feature) => cellText(terminal.name, terminal.support[feature.id])).join(' | ')} |`,
      ),
    ].join('\n'),
  ])
}
