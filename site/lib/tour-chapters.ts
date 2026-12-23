import { TERMINALS } from '../../src/core/terminals.ts'

export interface Chapter {
  title: string
  text: string
  command?: string
}

export const CHAPTERS: readonly Chapter[] = [
  {
    title: 'Use the terminal you already love',
    text: `Keep the terminal you already use. ttheme works in ${TERMINALS.length} of them.`,
    command: 'npx ttheme init',
  },
  {
    title: 'Pick a palette just by looking',
    text: 'Run ttheme and every palette shows on your tab as you move. No manual needed.',
  },
  {
    title: 'Put your favorite art behind your text',
    text: 'Find art of your character, cut it out and set how strongly it shows.',
  },
  {
    title: 'Keep your text easy to read',
    text: 'Every palette is checked, so it stays cute and still easy on your eyes.',
  },
  {
    title: 'Give every tab its own palette',
    text: 'Open a new tab and a different character greets you.',
  },
  {
    title: 'Set a palette for each project',
    text: 'Pin a palette to a folder, a repository or an ssh host, and always know where you are.',
    command: 'ttheme pin',
  },
  {
    title: 'Switch setups with presets!',
    text: 'Keep one setup for work and one for home, and switch every tab at once.',
    command: 'ttheme preset',
  },
  {
    title: 'Share your palette',
    text: 'Send your palette to a friend as a link, pictures included.',
  },
  {
    title: 'Open your own marketplace',
    text: 'Publish your palettes on GitHub, and any fan can add them with one command.',
    command: 'ttheme marketplace add alice/ttheme-pastel',
  },
]
