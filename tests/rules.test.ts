import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../src/root.ts'

const listed = (...patterns: string[]) =>
  execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...patterns], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((file) => file !== '' && existsSync(join(ROOT, file)))

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8')

const matching = (files: string[], pattern: RegExp) =>
  files.flatMap((file) =>
    read(file)
      .split('\n')
      .flatMap((line, i) => (pattern.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : [])),
  )

const ZSH = listed(
  'shell/*.zsh',
  'tests/*.zsh',
  'tools/sandbox/*.zsh',
  '.githooks/*',
  '.claude/hooks/*',
  'tests/*.sh',
  '.github/actions/*.sh',
)

const BASH = listed('shell/*.bash')

const SOURCE = listed('src/*.ts').filter((file) => !file.endsWith('.test.ts'))

const SITE = listed('site/app/*', 'site/client/*', 'site/components/*', 'site/lib/*', 'site/*.ts').filter((file) =>
  /\.(tsx?|css)$/.test(file),
)

const TEXT = [...SOURCE, ...listed('shell/*', 'docs/*.md', 'skills/*.md', 'README.md'), ...SITE]

test('shell code carries no comments', () => {
  const found = execFileSync(
    'zsh',
    [
      '-fc',
      'for f; do t=$(<$f); for w in ${(Z+c+)t}; do [[ $w == \\#* && $w != \\#!* ]] && print -r -- "$f: ${w[1,80]}"; done; done; true',
      'zsh',
      ...ZSH,
      ...BASH,
    ],
    { cwd: ROOT, encoding: 'utf8' },
  )

  assert.equal(found, '')
})

test('a count in zsh is (( ++x )), since (( x++ )) from 0 fails the command and err_return leaves the function', () => {
  assert.deepEqual(matching(ZSH, /(?<!\$)\(\(\s*[\w$[\]]+\+\+\s*\)\)/), [])
})

test('the shell never writes the constructs a terminal mishandles', () => {
  const ruled: [RegExp, string][] = [
    [
      /exec \{\w+\}<>\/dev\/tty\s+2>/,
      'open the tty as { exec {fd}<>/dev/tty } 2>/dev/null, or a missing tty prints to the screen',
    ],
    [/SetColors=preset=/, 'a color preset is no shortcut: iTerm2 keeps it over the profile'],
    [/P\$p/, 'Contour hangs on DCS $p'],
    [/rex do client/, "Rex's Remote Control is off by default"],
    [/(dark|light)-theme\.auto\.conf/, "kitty's auto theme files fight the appearance hook"],
  ]

  const found = ruled.flatMap(([pattern, why]) =>
    matching([...ZSH, ...listed('shell/*'), ...SOURCE], pattern).map((line) => `${line} — ${why}`),
  )

  const widgets = matching(ZSH, /add-zle-hook-widget\s+(-d\s+)?[a-z]/).filter(
    (line) => !/add-zle-hook-widget\s+(-d\s+)?line-init __tt_line_init\b/.test(line),
  )

  assert.deepEqual([...found, ...widgets], [])
})

test('a time zstat reads is in nanoseconds, which tells two writes in one second apart', () => {
  assert.deepEqual(matching(ZSH, /\bzstat\b(?!.*-F %s\.%N).*(\+[amc]time\b|\s-H\s)/), [])
})

test('a pty session ends through stop, never a bare zpty -d', () => {
  const outside = ZSH.flatMap((file) => {
    const lines = read(file).split('\n')

    return lines.flatMap((line, i) => {
      if (!/\bzpty -d\b/.test(line)) {
        return []
      }

      const owner = lines
        .slice(0, i)
        .reverse()
        .find((above) => /^[\w-]+\(\) \{/.test(above))

      return owner?.startsWith('stop()') ? [] : [`${file}:${i + 1} ${line.trim()}`]
    })
  })

  assert.deepEqual(outside, [])
})

test('mise.toml keeps every ${# inside {% raw %}, since tera reads {# as a comment', () => {
  const outside = read('mise.toml').replace(/\{%\s*raw\s*%\}[\s\S]*?\{%\s*endraw\s*%\}/g, '')

  assert.deepEqual(outside.match(/.*\{#.*/g) ?? [], [])
})

test('package.json takes no scripts: every task is a mise task', () => {
  assert.doesNotMatch(read('package.json'), /"scripts"\s*:/)
})

test('every action a workflow uses is pinned to a full commit SHA', () => {
  assert.deepEqual(
    matching(listed('.github/*.yml'), /^\s*(-\s+)?uses:\s+(?!\.\/|docker:\/\/)(?!\S+@[0-9a-f]{40}(\s|$))/),
    [],
  )
})

test('no package the project ruled out is a dependency', () => {
  const ruled = /onnx|rembg|background-removal|^@elysia\/html$/

  const names = ['package.json', 'site/package.json'].flatMap((file) => {
    const pkg = JSON.parse(read(file)) as Record<string, Record<string, string> | undefined>

    return [pkg.dependencies, pkg.devDependencies].flatMap((deps) => Object.keys(deps ?? {}))
  })

  assert.deepEqual(
    names.filter((name) => ruled.test(name)),
    [],
  )
})

test('the bundle uses no regular expression syntax node 22 lacks', () => {
  const modifiers = matching(SOURCE, /\(\?[ims]*-?[ims]+:/)

  const repeated = SOURCE.flatMap((file) =>
    read(file)
      .split('\n')
      .flatMap((line, i) => {
        const names = [...line.matchAll(/\(\?<([A-Za-z_]\w*)>/g)].map(([, name]) => name)

        return new Set(names).size < names.length ? [`${file}:${i + 1} ${line.trim()}`] : []
      }),
  )

  assert.deepEqual([...modifiers, ...repeated], [])
})

test('the site links out without noreferrer, describes itself as source code and never skips rendering a list', () => {
  assert.deepEqual(matching(SITE, /noreferrer|SoftwareApplication|content-visibility:\s*auto/), [])
})

test('no text uses a middle dot', () => {
  assert.deepEqual(matching(TEXT, /·/), [])
})

const INSTRUCTIONS = listed(
  '*AGENTS.md',
  '.claude/rules/*.md',
  '.agents/skills/*.md',
  'skills/*.md',
  'HACKING.md',
  'CONTRIBUTING.md',
)

const TRACKED = new Set(
  listed('.').flatMap((file) => {
    const parts = file.split('/')

    return parts.map((_, i) => parts.slice(0, i + 1).join('/'))
  }),
)

const bases = (file: string) => {
  const skill = file.match(/^(.*skills\/[^/]+)\//)?.[1]

  return [...new Set(['', dirname(file) === '.' ? '' : dirname(file), skill ?? ''])]
}

test('every repository path an instruction file names exists', () => {
  const missing = INSTRUCTIONS.flatMap((file) =>
    [...read(file).matchAll(/`([^`\s]+)`/g)].flatMap(([, token = '']) => {
      const path = token.replace(/[:#].*$/, '').replace(/\/$/, '')

      if (!path.includes('/') || /[<>*{}$~…]|^\/|^https?:/.test(path)) {
        return []
      }

      const candidates = bases(file).flatMap((base) => {
        const joined = posix.join(base, path)

        return TRACKED.has(posix.join(base, path.split('/')[0] ?? '')) ? [joined] : []
      })

      return candidates.length === 0 || candidates.some((candidate) => TRACKED.has(candidate) || ignored(candidate))
        ? []
        : [`${file}: ${token}`]
    }),
  )

  assert.deepEqual(missing, [])
})

function ignored(path: string): boolean {
  try {
    return execFileSync('git', ['check-ignore', '--no-index', path, `${path}/`], { cwd: ROOT, encoding: 'utf8' }) !== ''
  } catch {
    return false
  }
}
