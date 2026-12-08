import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { messageOf } from '../core/caught.ts'
import { indexKept, noStars, starsKept } from '../messages/pages.ts'
import { reach } from '../store/available.ts'
import { INDEX_URL, parseIndex } from '../store/marketplace-index.ts'
import { buildIndex, repoFacts } from './showcase.ts'

const REPO = 'ttheme-project/ttheme'

const STARS_URL = new URL('stars.json', INDEX_URL).href

async function index(): Promise<string> {
  try {
    return await buildIndex(process.env.GITHUB_TOKEN)
  } catch (error) {
    process.stderr.write(`${indexKept(messageOf(error))}\n`)
    const text = await (await reach(INDEX_URL)).text()
    parseIndex(text)

    return text
  }
}

async function stars(): Promise<string | null> {
  try {
    const { stars } = await repoFacts(REPO, process.env.GITHUB_TOKEN)

    return `${JSON.stringify({ repo: REPO, stars })}\n`
  } catch (error) {
    process.stderr.write(`${starsKept(messageOf(error))}\n`)
  }

  try {
    return await (await reach(STARS_URL)).text()
  } catch (error) {
    process.stderr.write(`${noStars(messageOf(error))}\n`)

    return null
  }
}

const out = process.argv[2] ?? 'pages'

mkdirSync(out, { recursive: true })

writeFileSync(join(out, 'marketplaces.json'), await index())

const starred = await stars()

if (starred !== null) writeFileSync(join(out, 'stars.json'), starred)
