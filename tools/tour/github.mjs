import { readFileSync } from 'node:fs'

const REPO = 'https://codeload.github.com/alice/ttheme-pastel/'

const ask = globalThis.fetch

globalThis.fetch = async (url, init) =>
  String(url).startsWith(REPO) ? new Response(readFileSync(process.env.TTHEME_TOUR_REPO)) : ask(url, init)
