export interface Passage {
  url: string
  title: string
  section: string | null
  names: string
  text: string
  words: string
}

export interface Match {
  passage: Passage
  score: number
}

export interface PassageIndex {
  passages: readonly Passage[]
  counts: ReadonlyMap<string, ReadonlyMap<number, number>>
  lengths: readonly number[]
  average: number
}

const UNSPACED = String.raw`[\p{sc=Han}\p{sc=Hira}\p{sc=Kana}\p{sc=Hang}ー]`

const RUN = new RegExp(String.raw`${UNSPACED}+|(?:(?!${UNSPACED})\p{L})+|\p{N}+`, 'gu')

const STARTS_UNSPACED = new RegExp(`^${UNSPACED}`, 'u')

const EACH_UNSPACED = new RegExp(UNSPACED, 'gu')

const FILLER = new Set(
  'a an and any are as at be been but by can could did do does for from get had has have how i if in into is it its me my of one or our please should so some than that the their them then there these they this those to us was we were what when where which who why will with would you your'.split(
    ' ',
  ),
)

const SAID_AS = [
  ['theme', 'palette'],
  ['scheme', 'palette'],
  ['colorscheme', 'palette'],
  ['colour', 'color'],
  ['wallpaper', 'picture'],
  ['background', 'picture'],
  ['image', 'picture'],
  ['art', 'picture'],
  ['directory', 'folder'],
  ['project', 'folder'],
  ['repo', 'repository'],
  ['profile', 'preset'],
  ['shortcut', 'key'],
  ['hotkey', 'key'],
  ['keybinding', 'key'],
  ['install', 'init'],
  ['setup', 'init'],
  ['remove', 'drop'],
  ['delete', 'remove drop'],
  ['config', 'configuration'],
  ['automatic', 'auto'],
  ['night', 'dark'],
  ['appearance', 'mode'],
  ['accessibility', 'contrast'],
  ['readable', 'contrast'],
  ['blind', 'deuteranope'],
] as const

const NAME_WEIGHT = 4

const SAID_AS_WEIGHT = 0.6

const SATURATION = 2

const LENGTH_WEIGHT = 0.5

const UNKNOWN_RARITY = 3

const LEAST_SCORE = 0.12

const LEAST_SHARE = 0.4

const MOST_MATCHES = 10

const MOST_ASKED = 2000

function stemOf(word: string): string {
  if (word.length < 3) return word

  const base = word
    .replace(/ies$/, 'y')
    .replace(/(ss|sh|ch|x|z)es$/, '$1')
    .replace(/([^su])s$/, '$1')
    .replace(/^(.*[aeiouy].+)(?:ation|ing|ed)$/, '$1')
    .replace(/^(.{2,})e$/, '$1')

  return base.replace(/^(.{2,})([bdgklmnprt])\2$/, '$1$2')
}

function pairsOf(run: string): string[] {
  const chars = Array.from(run)

  return chars.length < 2 ? [run] : chars.slice(1).map((char, at) => `${chars[at]}${char}`)
}

function plainOf(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/(\p{sc=Latin})\p{M}+/gu, '$1')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
}

function termsOf(text: string): string[] {
  return (plainOf(text).match(RUN) ?? []).flatMap((run) =>
    STARTS_UNSPACED.test(run) ? pairsOf(run) : FILLER.has(run) ? [] : [stemOf(run)],
  )
}

const OTHER_TERMS = new Map(
  SAID_AS.flatMap(([said, meant]) => termsOf(said).map((term) => [term, termsOf(meant)] as const)),
)

export function indexOf(passages: readonly Passage[]): PassageIndex {
  const counts = new Map<string, Map<number, number>>()

  const lengths = passages.map(({ names, words }, at) => {
    const fields = [
      { terms: [...termsOf(names), ...(plainOf(names).match(EACH_UNSPACED) ?? [])], weight: NAME_WEIGHT },
      { terms: termsOf(words), weight: 1 },
    ]

    for (const { terms, weight } of fields)
      for (const term of terms) {
        const held = counts.get(term) ?? new Map<number, number>()
        held.set(at, (held.get(at) ?? 0) + weight)
        counts.set(term, held)
      }

    return fields.reduce((sum, { terms }) => sum + terms.length, 0)
  })

  return { passages, counts, lengths, average: lengths.reduce((sum, length) => sum + length, 0) / lengths.length }
}

export function matchesFor({ passages, counts, lengths, average }: PassageIndex, query: string): Match[] {
  const scores = new Map<number, number>()
  let most = 0

  for (const term of new Set(termsOf(query.slice(0, MOST_ASKED)))) {
    const said = new Map<number, number>()

    for (const [form, weight] of [
      [term, 1] as const,
      ...(OTHER_TERMS.get(term) ?? []).map((other) => [other, SAID_AS_WEIGHT] as const),
    ])
      for (const [at, count] of counts.get(form) ?? []) said.set(at, (said.get(at) ?? 0) + weight * count)

    const rarity = Math.log(1 + (passages.length - said.size + 0.5) / (said.size + 0.5))
    most += said.size > 0 ? rarity : UNKNOWN_RARITY

    for (const [at, count] of said) {
      const length = 1 - LENGTH_WEIGHT + (LENGTH_WEIGHT * (lengths[at] ?? 0)) / average
      scores.set(at, (scores.get(at) ?? 0) + (rarity * count) / (count + SATURATION * length))
    }
  }

  const ranked = [...scores]
    .map(([at, score]) => ({ at, score: score / most }))
    .sort((a, b) => b.score - a.score || a.at - b.at)

  const least = Math.max(LEAST_SCORE, (ranked[0]?.score ?? 0) * LEAST_SHARE)

  return ranked
    .slice(0, MOST_MATCHES)
    .flatMap(({ at, score }) => (score >= least ? [{ passage: passages[at] as Passage, score }] : []))
}
