import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CHANGELOG = join(import.meta.dirname, '..', 'CHANGELOG.md')
const PARTS = ['New in this release', 'Bug fixes', 'All changes']

const FACES = new Map([
  [
    'New in this release',
    [
      '(ﾉ>ω<)ﾉ ✧',
      'ヽ(>∀<☆)ノ',
      '\\(≧▽≦)/',
      '٩(>ω<)۶',
      '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
      '(ㅎㅅㅎ)/',
      '☆*:.｡.o(≧▽≦)o.｡.:*☆',
      '(ง>ㅂ<)ง ✧',
      'o(≧▽≦)o',
      'ヽ(＾▽＾)ノ',
      '(｡>ω<｡)ﾉ ✧',
      '>ω< ✧',
    ],
  ],
  [
    'Recent releases',
    ['(>ω<)ゞ', '(｀・ω・´)ゞ', '(・ω・)ノ', '(^^)/', '(￣▽￣)ノ', 'ヾ(・∀・)ノ', '( ˘ω˘ )ノ', '(｡•ᴗ•｡)ﾉ', '(＾▽＾)ゞ'],
  ],
  [
    'Bug fixes',
    [
      '(>﹏<) → (>ω<)',
      '(;´д｀) → (´▽｀)',
      '(ㅠㅅㅠ) → (ㅎㅅㅎ)',
      '(T_T) → (^_^)',
      '(×_×) → (・ω・)',
      '(´；ω；｀) → (´∀｀)',
      '(ノД`) → (^ω^)',
      '(ㅠㅠ) → (^^)',
      '(X_X) → (>ω<)',
      '(｡>﹏<｡) → (｡•ᴗ•｡)',
      '( ˘ω˘ ) → (・ω・)',
    ],
  ],
  ["What's next", ['(・ω・)ノ', '(｀・ω・´)', '(＾▽＾)ノ', '(>ω<)ノ', '( ˘ω˘ )', '(｡•ᴗ•｡)']],
  ['All changes', ['φ(>ω<)', 'φ(・ω・ )', 'φ(..)', '_φ(￣ー￣ )', 'φ(｀・ω・´)', 'φ( ˘ω˘ )', 'φ(＾▽＾ )', 'φ(｡•ᴗ•｡)']],
])

const GUIDE = `Before mise run release, a docs commit tops ## Unreleased with the release's summary, in this shape:

### <the headline change>! Plus <two or three more> <a kaomoji, such as (ﾉ>ω<)ﾉ or ¯\\_(ツ)_/¯>

<a sentence on the headline change>. In this release:

- <the headline change, in a line>
- <the next one>
- <the next one>

Plus <the rest, comma by comma>.

#### New in this release

- **<area>:** <what a user can do now, in a sentence or two>

#### Bug fixes

- **<area>:** <what no longer goes wrong, in a sentence or two>

#### All changes

- <the lines each change added, as they were>

A > line may follow the Plus line, and one of New in this release and Bug fixes may go. The three lines also stand for the release under Recent releases in the next two. The headline is plain text: write it as it should look, kaomoji and all, and mise run release escapes it into Markdown as it turns ## Unreleased into the version. The release notes put a kaomoji after each heading of their own, turning through FACES in tests/notes.ts from one release to the next. Keep emoji out: the bold area names what a line is about, and the kaomoji only its mood. Write what a user sees, without file or code names.`

interface Summary {
  preamble: string[]
  parts: [string, string[]][]
}

const VERSION = /^\d+\.\d+\.\d+$/
const CANARY = /^\d+\.\d+\.\d+-canary\.\d+$/

const bullet = (line: string): boolean => line.startsWith('- ')

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

const env = (name: string): string => process.env[name] ?? fail(`${name} is not set`)

const sections = (text: string): Map<string, string[]> => {
  const found = new Map<string, string[]>()
  let current: string[] | undefined

  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      current = []
      found.set(line.slice(3), current)
    } else {
      current?.push(line)
    }
  }

  return found
}

const summary = (lines: string[]): Summary | { problem: string } => {
  const body = lines.join('\n').trim().split('\n')

  if (!body[0]?.startsWith('### ')) {
    return { problem: 'it does not start with a ### headline' }
  }

  const preamble: string[] = []
  const parts: [string, string[]][] = []

  for (const [at, line] of body.entries()) {
    if (line.startsWith('#### ')) {
      const name = line.slice(5)
      const last = parts.at(-1)

      if (!PARTS.includes(name)) {
        return { problem: `#### ${name} is none of ${PARTS.map((part) => `#### ${part}`).join(', ')}` }
      }

      if (last && PARTS.indexOf(last[0]) >= PARTS.indexOf(name)) {
        return { problem: `#### ${name} comes after #### ${last[0]}, where the order is ${PARTS.join(', ')}` }
      }

      parts.push([name, []])
    } else if (at > 0 && line.startsWith('### ')) {
      return { problem: `${line} is a second headline` }
    } else {
      ;(parts.at(-1)?.[1] ?? preamble).push(line)
    }
  }

  const count = preamble.filter(bullet).length

  if (count !== 3) {
    return { problem: `its summary has ${count} lines starting with - where it takes 3` }
  }

  if (parts.at(-1)?.[0] !== 'All changes') {
    return { problem: 'it has no #### All changes, which holds the lines each change added' }
  }

  if (parts.length < 2) {
    return { problem: 'it has neither #### New in this release nor #### Bug fixes' }
  }

  const empty = parts.find(([, part]) => !part.some(bullet))

  if (empty) {
    return { problem: `#### ${empty[0]} has no lines starting with -` }
  }

  return { preamble, parts }
}

const block = (lines: string[]): string => lines.join('\n').trim()

const markdown = (text: string): string => text.replace(/[\\`*_~[\]<>&#]/g, '\\$&')

const face = (heading: string, version: string): string => {
  const pool = FACES.get(heading) ?? []

  return markdown(pool[Number(version.split('.').at(-1)) % pool.length] ?? '')
}

const recent = (all: Map<string, string[]>, versions: string[]): string[] => {
  const repo = `${env('GITHUB_SERVER_URL')}/${env('GITHUB_REPOSITORY')}`

  return versions
    .flatMap((older) => {
      const found = summary(all.get(older) ?? [])

      return 'problem' in found
        ? []
        : [[`**[v${older}](${repo}/releases/tag/v${older})**`, ...found.preamble.filter(bullet)].join('\n')]
    })
    .slice(0, 2)
}

const render = (version: string, own: Summary, older: string[]): string => {
  const parts = own.parts.map(([name, part]) => `### ${name} ${face(name, version)}\n\n${block(part)}`)

  if (older.length > 0) {
    parts.splice(
      own.parts[0]?.[0] === 'New in this release' ? 1 : 0,
      0,
      `### Recent releases ${face('Recent releases', version)}\n\n${older.join('\n\n')}`,
    )
  }

  return `${[block(own.preamble).replace(/^### /, '## '), ...parts].join('\n\n')}\n`
}

const notes = (version: string): string => {
  const all = sections(readFileSync(CHANGELOG, 'utf8'))
  const own = summary(all.get(version) ?? fail(`CHANGELOG.md has no ## ${version}`))

  if ('problem' in own) {
    return fail(`## ${version} in CHANGELOG.md has no release summary: ${own.problem}\n\n${GUIDE}`)
  }

  const versions = [...all.keys()]

  return render(version, own, recent(all, versions.slice(versions.indexOf(version) + 1)))
}

const canary = (version: string): string => {
  const all = sections(readFileSync(CHANGELOG, 'utf8'))
  const lines = all.get('Unreleased') ?? []

  if (!lines.some(bullet)) return ''
  const versions = [...all.keys()].filter((key) => VERSION.test(key))
  const own = summary(lines)
  const attempt = `Try it with \`npx ttheme@${version} init\`.`

  if ('problem' in own) {
    const headline = `### What's next after v${versions[0] ?? fail('CHANGELOG.md has no released version')} ${face("What's next", version)}`

    return render(version, { preamble: [headline, '', attempt], parts: [['All changes', lines]] }, [])
  }

  const [headline = '', ...rest] = own.preamble

  return render(
    version,
    { ...own, preamble: [`### ${markdown(headline.slice(4))}`, '', attempt, ...rest] },
    recent(all, versions),
  )
}

const check = (): void => {
  const lines = sections(readFileSync(CHANGELOG, 'utf8')).get('Unreleased') ?? []

  if (!lines.some(bullet)) {
    fail('release: CHANGELOG.md has nothing under ## Unreleased — add a line for each change a user would notice')
  }

  const found = summary(lines)

  if ('problem' in found) {
    fail(`release: ## Unreleased in CHANGELOG.md has no release summary: ${found.problem}\n\n${GUIDE}`)
  }
}

const cut = (version: string): void => {
  const lines = readFileSync(CHANGELOG, 'utf8').split('\n')
  const at = lines.indexOf('## Unreleased')
  const head = lines.findIndex((line, index) => index > at && line.trim() !== '')
  const headline = lines[head]

  if (at < 0 || !headline?.startsWith('### ')) {
    fail('release: ## Unreleased in CHANGELOG.md does not start with a ### headline')

    return
  }

  lines[head] = `### ${markdown(headline.slice(4))}`
  lines.splice(at + 1, 0, '', `## ${version}`)
  writeFileSync(CHANGELOG, lines.join('\n'))
}

const [arg, version] = process.argv.slice(2)

if (arg === 'check') {
  check()
} else if (arg === 'cut' && version && VERSION.test(version)) {
  cut(version)
} else if (arg && VERSION.test(arg)) {
  process.stdout.write(notes(arg))
} else if (arg && CANARY.test(arg)) {
  process.stdout.write(canary(arg))
} else {
  fail(
    'usage: bun tests/notes.ts check | cut <x.y.z> | <x.y.z[-canary.N]> — checks the release summary atop ## Unreleased, turns ## Unreleased into the version with its headline escaped into Markdown, or prints the GitHub release notes of a version from CHANGELOG.md, which for a canary is ## Unreleased, and nothing when that is empty',
  )
}
