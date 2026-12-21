import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { decodePng, pngHead } from '../core/png.ts'
import { type ShotColors, shotLayout, shotSvg } from '../core/shot.ts'
import { ROOT } from '../root.ts'
import { type DataHome, ttData } from '../store/paths.ts'
import { readBackdrop } from './conf.ts'
import { installedLayer } from './shot-picture.ts'
import { backgroundsDir } from './store.ts'

export const SHOT_WASM = 'resvg.wasm'
export const SHOT_FONTS = ['mono-regular.ttf', 'mono-bold.ttf'] as const

const FALLBACK = 'JetBrains Mono'
const ADVANCE = 0.6
const SYSTEM = ['Menlo', 'DejaVu Sans Mono', 'Liberation Mono', 'Noto Sans Mono']
const WAIT = 3000

const FONT_FILES = `ObjC.import('AppKit')
function run(argv) {
  const members = $.NSFontManager.sharedFontManager.availableMembersOfFontFamily(argv[0])
  if (members.isNil() || members.count === 0) return ''
  const paths = []
  for (let i = 0; i < members.count; i++) {
    const member = members.objectAtIndex(i)
    const weight = ObjC.unwrap(member.objectAtIndex(2))
    const traits = ObjC.unwrap(member.objectAtIndex(3))
    if (traits & 1) continue
    const font = $.NSFont.fontWithNameSize(member.objectAtIndex(0), 12)
    if (font.isNil()) continue
    const url = font.fontDescriptor.objectForKey('NSCTFontFileURLAttribute')
    if (!url.isNil()) paths.push(weight + ' ' + ObjC.unwrap(url.path))
  }
  return paths.join('\\n')
}`

export interface ShotRequest {
  dataHome: DataHome
  name: string
  home: string
  title: string
  colors: ShotColors
  width: number
  height: number
  family?: string
}

let started: Promise<void> | undefined

function bundled(dataHome: DataHome, file: string): string | undefined {
  return [join(ttData(dataHome), 'current', file), join(ROOT, 'bin', file)].find((path) => existsSync(path))
}

function engine(dataHome: DataHome): Promise<void> {
  started ??= initWasm(
    readFileSync(
      bundled(dataHome, SHOT_WASM) ?? createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm'),
    ),
  )

  return started
}

function ran(command: string, args: readonly string[]): string | undefined {
  const done = spawnSync(command, args, { encoding: 'utf8', timeout: WAIT, stdio: ['ignore', 'pipe', 'ignore'] })

  return done.status === 0 ? done.stdout.trim() : undefined
}

function fontFiles(family: string): string[] {
  if (process.platform === 'darwin') {
    const found = (ran('osascript', ['-l', 'JavaScript', '-e', FONT_FILES, family]) ?? '')
      .split('\n')
      .flatMap((line) => {
        const [, weight, path] = /^(\d+) (\/.+)$/.exec(line) ?? []

        return path ? [{ weight: Number(weight), path }] : []
      })
      .sort((a, b) => Math.abs(a.weight - 5) - Math.abs(b.weight - 5))

    return [...new Set(found.map((face) => face.path))]
  }

  const matched = ran('fc-match', ['-f', '%{family}\n%{file}', family])?.split('\n')

  if (!matched?.[1] || !matched[0]?.toLowerCase().split(',').includes(family.toLowerCase())) {
    return []
  }

  const bold = ran('fc-match', ['-f', '%{file}', `${family}:bold`])

  return [...new Set([matched[1], ...(bold ? [bold] : [])])]
}

interface Fonts {
  family: string
  buffers: Uint8Array[]
}

function fontsOf(dataHome: DataHome, family: string | undefined): Fonts {
  const fallback = SHOT_FONTS.flatMap((file) => {
    const path = bundled(dataHome, file)

    return path ? [path] : []
  })

  const own = family ? fontFiles(family) : []

  const read = (paths: readonly string[]) =>
    paths.flatMap((path) => {
      try {
        return [new Uint8Array(readFileSync(path))]
      } catch {
        return []
      }
    })

  const owned = read(own)

  if (owned.length > 0 && family) {
    return { family, buffers: [...owned, ...read(fallback)] }
  }

  if (fallback.length > 0) {
    return { family: FALLBACK, buffers: read(fallback) }
  }

  for (const system of SYSTEM) {
    const found = read(fontFiles(system))

    if (found.length > 0) {
      return { family: system, buffers: found }
    }
  }

  return { family: FALLBACK, buffers: [] }
}

function options(buffers: Uint8Array[]) {
  return {
    font: { fontBuffers: buffers, defaultFontFamily: FALLBACK, loadSystemFonts: false },
  }
}

function advanceOf(family: string, buffers: Uint8Array[]): number {
  const width = (count: number) => {
    const resvg = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="40"><text x="0" y="30" font-family="${family.replaceAll('"', '')}" font-size="10">${'0'.repeat(count)}</text></svg>`,
      options(buffers),
    )

    const box = resvg.getBBox()
    resvg.free()

    return box?.width ?? 0
  }

  const advance = (width(200) - width(100)) / 1000

  return advance > 0.3 && advance < 1.2 ? advance : ADVANCE
}

function pictureOf(request: ShotRequest, width: number, height: number): string | undefined {
  const picture = readBackdrop(backgroundsDir(request.dataHome), request.name, request.home)

  if (!picture || picture.opacity <= 0 || !existsSync(picture.image)) {
    return undefined
  }

  const bytes = new Uint8Array(readFileSync(picture.image))

  if (!pngHead(bytes)) {
    return undefined
  }

  return installedLayer(decodePng(bytes), picture, request.colors.background, width, height)
}

export async function renderShot(request: ShotRequest): Promise<Uint8Array> {
  await engine(request.dataHome)
  const layout = shotLayout(request.width, request.height)
  const { family, buffers } = fontsOf(request.dataHome, request.family)
  const picture = pictureOf(request, layout.body.w, layout.body.h)

  const svg = shotSvg({
    title: request.title,
    colors: request.colors,
    layout,
    family,
    advance: advanceOf(family, buffers),
    ...(picture ? { picture } : {}),
  })

  const resvg = new Resvg(svg, options(buffers))
  const image = resvg.render()
  const png = image.asPng()
  image.free()
  resvg.free()

  return png
}
