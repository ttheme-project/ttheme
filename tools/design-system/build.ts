// Rebuilds the files of the ttheme Design System artifact (the one .claude/rules/site.md names) from the site's
// own build, so its previews are the site's CSS and components: `mise run site:design-system [-- --shots] [Card …]`.
// It writes project/components/bundle.css, project/fonts/*, project/tokens.json and every card's preview.html into
// tools/design-system/out/; the README, the cards' README.md and index.d.ts are prose and stay in the artifact.
// Publishing out/project to the artifact is a separate step.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import type { Theme } from '../../site/lib/themes.ts'
import { dumpDom, screenshot } from './chrome.ts'
import { COLOR_USAGE, SHADOW_USAGE, tokensJson } from './tokens.ts'

// No picture leaves the artifact: art.json reads as empty, so every part draws its own fallback (facets). Registered
// before any site module loads, which is why those come in by import() below.
Bun.plugin({
  name: 'no-art',
  setup(build) {
    build.onLoad({ filter: /\/site\/art\.json$/ }, () => ({ contents: 'export default {}', loader: 'js' }))
  },
})

const { themes } = await import('../../site/lib/builtin.ts')
const { inMode } = await import('../../site/lib/themes.ts')
const { wearOwn, wearVars, withMarks } = await import('../../site/lib/wear.ts')

const { values, positionals: only } = parseArgs({
  args: Bun.argv.slice(2),
  options: { shots: { type: 'boolean' } },
  allowPositionals: true,
})

const OUT = join(import.meta.dir, 'out')
const PROJECT = join(OUT, 'project')
const ASSETS = join(import.meta.dir, '../../site/.vercel/output/static/assets')

// miku is what every page but the landing wears until a visitor picks; the landing wears its first cast member.
export const THEMES = [
  { id: 'miku', name: 'miku, dark (the site default)', theme: 'hatsune-miku', mode: 'dark' },
  { id: 'miku-light', name: 'miku, light', theme: 'hatsune-miku', mode: 'light' },
  { id: 'asuka', name: 'asuka, dark (the landing)', theme: 'souryuu-asuka-langley', mode: 'dark' },
  { id: 'asuka-light', name: 'asuka, light', theme: 'souryuu-asuka-langley', mode: 'light' },
] as const

type Face = { family: string; file: string; weight: string; style: string; unicodeRange?: string }

function slotsOf(name: string, mode: 'dark' | 'light'): [string, string][] {
  const theme = themes.find((one) => one.name === name) as Theme
  const worn = inMode(theme, mode)

  return withMarks([...wearVars(worn), ...wearOwn(worn)])
}

// bundle.css: the site's compiled stylesheet, its real font faces moved to tokens.json with their files under
// fonts/, its light-mode rules also answering a preview frame's data-theme (the frame never sets data-mode), and
// each theme's slots at the end.
function writeBundle(): Face[] {
  const cssFile = readdirSync(ASSETS).find((name) => /^site-.*\.css$/.test(name))

  if (!cssFile) throw new Error(`no site-*.css in ${ASSETS}: run mise run site:build first`)
  const css = readFileSync(join(ASSETS, cssFile), 'utf8')
  const faces: Face[] = []
  mkdirSync(join(PROJECT, 'fonts'), { recursive: true })

  const stripped = css.replace(/@font-face\{([^}]*)\}/g, (whole, body: string) => {
    const family = /font-family:\s*'?([^;']+)'?/.exec(body)?.[1] ?? ''

    if (family.endsWith('Fallback')) return whole
    const file = /url\(([^)]+\.woff2)\)/.exec(body)?.[1] as string
    const range = /unicode-range:\s*([^;]+)/.exec(body)?.[1]?.trim()
    copyFileSync(join(ASSETS, file), join(PROJECT, 'fonts', file))
    faces.push({
      family,
      file: `fonts/${file}`,
      weight: /font-weight:\s*([^;]+)/.exec(body)?.[1]?.trim() ?? '400',
      style: /font-style:\s*([^;]+)/.exec(body)?.[1]?.trim() ?? 'normal',
      ...(range ? { unicodeRange: range } : {}),
    })

    return ''
  })

  const light = '[data-theme$="-light"]'
  const dark = THEMES.filter(({ mode }) => mode === 'dark')
    .map(({ id }) => `[data-theme="${id}"]`)
    .join(',')

  const moded = stripped
    .replaceAll(':root:not([data-mode=light])', `:root:not([data-mode=light],${light})`)
    .replace(/(?<!,)\[data-mode=light\]/g, `:is([data-mode=light],${light})`)
    .replace(/\[data-mode=dark\]/g, `:is([data-mode=dark],${dark})`)

  const slots = THEMES.map(({ id, theme, mode }, at) => {
    const selector = at === 0 ? `:root,[data-theme="${id}"]` : `[data-theme="${id}"]`
    const vars = slotsOf(theme, mode).map(([name, value]) => `${name}:${value}`)

    return `${selector}{${[...vars, `color-scheme:${mode} only`].join(';')}}`
  }).join('\n')

  const banner = `/* ttheme — the site's compiled stylesheet (${cssFile}), its font faces in tokens.json, then each theme's palette slots. */\n`
  mkdirSync(join(PROJECT, 'components'), { recursive: true })
  writeFileSync(join(PROJECT, 'components/bundle.css'), `${banner}${moded}\n${slots}\n`)
  writeFileSync(join(OUT, 'fonts.json'), JSON.stringify(faces, null, 2))

  return faces
}

export type Resolved = Record<string, { colors: Record<string, string>; shadows: Record<string, string> }>

// Every colour and shadow token per theme, as Chrome resolves bundle.css with no contrast or transparency
// preference: colours as hex, shadows as Chrome serializes them.
function resolve(): Resolved {
  const css = readFileSync(join(PROJECT, 'components/bundle.css'), 'utf8').replace(
    /@media \(prefers-(?:contrast|reduced-transparency)[^)]*\)/g,
    '@media not all',
  )

  const script = `
    const COLORS = ${JSON.stringify(Object.keys(COLOR_USAGE))}
    const SHADOWS = ${JSON.stringify(Object.keys(SHADOW_USAGE))}
    const THEMES = ${JSON.stringify(THEMES.map(({ id }) => id))}
    const probe = document.getElementById('probe')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const pixel = (color) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      return context.getImageData(0, 0, 1, 1).data
    }
    // A faint colour reads back with its channels rounded away, so read it opaque, and its alpha on its own.
    const hex = (color) => {
      const [r, g, b] = pixel('rgb(from ' + color + ' r g b / 1)')
      const [a] = pixel('rgb(from ' + color + ' calc(alpha * 255) 0 0)')
      const two = (n) => n.toString(16).padStart(2, '0')
      return '#' + two(r) + two(g) + two(b) + (a === 255 ? '' : two(a))
    }
    const result = {}
    for (const theme of THEMES) {
      document.documentElement.dataset.theme = theme
      const colors = {}
      for (const name of COLORS) {
        probe.style.color = 'var(--' + name + ')'
        colors[name] = hex(getComputedStyle(probe).color)
      }
      const shadows = {}
      for (const name of SHADOWS) {
        probe.style.filter = ''
        if (name === 'drop-shadow-md') {
          probe.style.boxShadow = ''
          probe.style.filter = 'drop-shadow(var(--elevation-drop))'
          shadows[name] = getComputedStyle(probe).filter.replace(/^drop-shadow\\((.*)\\)$/, '$1')
          continue
        }
        probe.style.boxShadow = name === 'shadow-glow'
          ? '0 8px 22px -8px color-mix(in oklab, var(--primary) 70%, transparent)'
          : 'var(--elevation-' + name.slice(7) + ')'
        shadows[name] = getComputedStyle(probe).boxShadow
      }
      result[theme] = { colors, shadows }
    }
    document.getElementById('out').textContent = JSON.stringify(result)
  `

  const page = join(OUT, '.resolve.html')
  writeFileSync(
    page,
    `<!doctype html><html><head><style>${css}</style></head><body><i id="probe"></i><pre id="out"></pre><script>${script}</script></body></html>`,
  )
  const dom = dumpDom(page, 400, 300, OUT)
  rmSync(page)
  const text = /<pre id="out">([\s\S]*?)<\/pre>/.exec(dom)?.[1] ?? ''

  return JSON.parse(text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')) as Resolved
}

// A card's look in two themes, for a person to check: out/shots/<Card>-<theme>.png.
function shoot(faces: Face[]) {
  const shots = join(OUT, 'shots')
  mkdirSync(shots, { recursive: true })
  const components = join(PROJECT, 'components')

  for (const card of readdirSync(components, { withFileTypes: true })) {
    if (!card.isDirectory() || (only.length > 0 && !only.includes(card.name))) continue
    const dir = join(components, card.name)
    const source = readFileSync(join(dir, 'preview.html'), 'utf8')
    const height = Math.max(Number(/height=(\d+)/.exec(source)?.[1] ?? 400), 120)
    const rel = (path: string) => relative(dir, join(PROJECT, path))

    const fonts = faces
      .map(
        (face) =>
          `@font-face{font-family:'${face.family}';src:url(${rel(face.file)}) format('woff2');font-weight:${face.weight};font-style:${face.style};font-display:block${face.unicodeRange ? `;unicode-range:${face.unicodeRange}` : ''}}`,
      )
      .join('\n')

    for (const theme of ['miku', 'asuka-light']) {
      const page = join(dir, `.shot-${theme}.html`)
      writeFileSync(
        page,
        source
          .replace(/<html[^>]*>/, `<html data-theme="${theme}">`)
          .replace(
            '<head>',
            `<head><style>${fonts}</style><link rel="stylesheet" href="${rel('components/bundle.css')}">`,
          ),
      )
      screenshot(page, 960, height, OUT, join(shots, `${card.name}-${theme}.png`))
      rmSync(page)
    }
  }

  console.log(`shots in ${relative(process.cwd(), shots)}`)
}

const faces = writeBundle()
const resolved = resolve()
writeFileSync(join(PROJECT, 'tokens.json'), `${JSON.stringify(tokensJson(THEMES, resolved, faces), null, 2)}\n`)
console.log(`bundle.css, ${faces.length} font files, tokens.json for ${THEMES.length} themes`)
process.env.DS_OUT = OUT
process.env.DS_CARDS = only.join(',')
await import('./cards.ts')

if (values.shots) shoot(faces)
