import type { Colors } from '../../src/core/backdrop-tone.ts'
import { SITES } from '../../src/core/booru-sites.ts'
import type { Post, Rendition } from '../../src/core/booru-terms.ts'
import { MAX_PIXELS } from '../../src/core/booru-terms.ts'
import { exposed, fileOf, rated } from '../../src/core/booru.ts'
import { decodeImage } from '../../src/core/png.ts'
import { shotLayout, shotSvg } from '../../src/core/shot.ts'
import { slugOf } from '../../src/core/theme.ts'
import { fetchBytes, fetchPost } from '../../src/pictures/booru-net.ts'
import { sharedLayer } from '../../src/pictures/shot-picture.ts'
import { CARD_HEIGHT, CARD_WIDTH } from './card.ts'
import { raster } from './raster.ts'
import type { Shared } from './share'

const TIMEOUT = 8000
const ADVANCE = 0.6
const DECODED = new Set(['jpg', 'jpeg', 'png'])

export interface ShotCard {
  png: Buffer
  complete: boolean
}

function versionFor(post: Post, width: number, height: number): Rendition | undefined {
  const versions = [post, ...post.smaller]
    .filter((version) => DECODED.has(version.ext) && version.width * version.height <= MAX_PIXELS)
    .sort((a, b) => a.width * a.height - b.width * b.height)

  return versions.find((version) => version.width >= width && version.height >= height) ?? versions.at(-1)
}

async function pictureFor(shared: Shared, colors: Colors, width: number, height: number): Promise<string | undefined> {
  const [picture] = shared.drafts[shared.index]?.pictures ?? []
  const site = picture && SITES.find((each) => each.key === picture.site)

  if (!picture || !site) {
    return undefined
  }

  const signal = AbortSignal.timeout(TIMEOUT)
  const post = await fetchPost(site, picture.id, signal)

  if (!post || !rated(site, post) || exposed(post).length > 0) {
    return undefined
  }

  const version = versionFor(post, width, height)

  if (!version) {
    return undefined
  }

  const from = fileOf(site, post, version)
  const source = decodeImage(await fetchBytes(from.site, from.url, signal), MAX_PIXELS)

  return sharedLayer(source, colors, picture, width, height)
}

export async function shotCard(shared: Shared): Promise<ShotCard> {
  const draft = shared.drafts[shared.index] ?? shared.drafts[0]

  if (!draft) {
    throw new Error('a share link with no palette')
  }

  const kit = await raster()
  const layout = shotLayout(CARD_WIDTH, CARD_HEIGHT)
  const colors: Colors = { ...draft, name: draft.name }
  let picture: string | undefined
  let complete = true

  try {
    picture = await pictureFor(shared, colors, layout.body.w, layout.body.h)
  } catch {
    complete = false
  }

  return {
    png: kit.png(
      shotSvg({
        title: slugOf(draft.name),
        colors: draft,
        layout,
        family: kit.family.mono,
        advance: ADVANCE,
        ...(picture ? { picture } : {}),
      }),
    ),
    complete,
  }
}
