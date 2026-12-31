import type { Mode } from '../../src/core/mode.ts'
import type { Tab } from './model.ts'
import { CAPABILITIES, type Capability, REFERENCE, type Term } from './terms.ts'

export interface Want {
  want: string
  picture?: string
  opacity?: string
  at?: Tab
}

export interface LookOptions extends Want {
  mode?: Mode
  unpainted?: true
  repaints?: number
  text?: true | Capability
  wears?: boolean
  busy?: boolean
}

export interface Elsewhere {
  open(): Promise<Tab>
  type(tab: Tab, line: string): Promise<void>
  launch(tab: Tab, line: string, marker: string): Promise<void>
  focus(tab: Tab): Promise<void>
  leave(): void
  appear(mode: Mode): Promise<void>
  look(label: string, want: Want & { busy?: boolean }): Promise<void>
}

export interface Probe {
  open(): Promise<Tab>
  type(tab: Tab, line: string): Promise<void>
  launch(tab: Tab, line: string, marker?: string): Promise<void>
  keys(tab: Tab, ...keys: string[]): Promise<void>
  expect(tab: Tab, marker: string): Promise<void>
  asked(tab: Tab, question: string): Promise<void>
  back(tab: Tab): Promise<void>
  answer(tab: Tab, line: string, question: string, keys: readonly string[]): Promise<void>
  quit(tab: Tab): Promise<void>
  focus(tab: Tab): Promise<void>
  look(label: string, options: LookOptions): Promise<void>
  config(line: string): void
  pin(dir: string, palette: string, preset?: string): void
  pinHost(host: string, palette: string): void
  wire(terminal: 'ghostty'): Promise<Elsewhere>
  appear(mode: Mode): Promise<void>
  cli(...args: string[]): Promise<string>
}

export interface Journey {
  id: string
  about: string
  unwired?: true
  patient?: true
  where?(term: Term): boolean
  run(p: Probe): Promise<void>
}

const TMUX = 'tmux -L pt$$ -f ~/.parity/tmux.conf new-session'

const BUSY = `zsh -fc 'stty raw -echo; printf "\\e[?1004hbusy>"; exec cat >/dev/null'`

export const JOURNEYS: Journey[] = [
  {
    id: 'new-tab',
    about: 'a new tab opens wearing the default palette and its picture, and knows what it wears',
    async run(p) {
      await p.open()
      await p.look('open', {
        want: 'ttheme-project@ttheme/lucky-star/izumi-konata',
        unpainted: true,
        repaints: 0,
        text: true,
      })
    },
  },
  {
    id: 'new-tab-seq',
    about: 'with new tabs rotating, a new tab opens on the next palette',
    async run(p) {
      p.config(': ${TTHEME_TAB_PALETTE:=seq}')
      await p.open()
      await p.look('open', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', text: true })
    },
  },
  {
    id: 'use',
    about: 'ttheme use paints the tab whole and puts up the palette’s picture',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'clear; ttheme use kita-ikuyo')
      await p.look('used', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', text: true })
    },
  },
  {
    id: 'use-plain',
    about: 'a palette without a picture takes the picture down',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use hatsune-miku')
      await p.look('used', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'hub',
    about:
      'the bare ttheme opens preview and browse as tabs: tab and shift+tab move between them, each repaints the tab as its cursor moves, and esc puts the tab back',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'k', 'o', 'n')
      await p.look('preview', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', wears: false })
      await p.keys(a, 'tab', 'k', 'i', 't', 'a')
      await p.look('browse', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', wears: false })
      await p.keys(a, 'shift-tab')
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', wears: false })
      await p.quit(a)
      await p.look('closed', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'default-here',
    about:
      'ttheme default in a tab that never painted: the tab shows what the terminal shows its new tabs, and knows it',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme default hatsune-miku')
      await p.look('here', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
    },
  },
  {
    id: 'default-keeps',
    about: 'a tab painted with a palette that has no picture keeps it through ttheme default',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use ayanami-rei')
      await p.type(a, 'ttheme default hatsune-miku')
      await p.look('here', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei' })
    },
  },
  {
    id: 'default',
    about: 'ttheme default reaches new tabs; a painted tab keeps its palette, and one that never painted follows it',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.type(b, 'ttheme default hatsune-miku')
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.focus(a)
      await p.look('unpainted', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
    },
  },
  {
    id: 'off',
    about:
      'ttheme off gives this tab the terminal’s own colors, then every other tab — at once where it sits idle at its prompt, else at its next prompt or focus — and new tabs',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.type(b, 'ttheme off')
      await p.look('here', { want: 'own' })
      await p.focus(a)
      await p.look('other', { want: 'own' })
      await p.open()
      await p.look('new', { want: 'own' })
    },
  },
  {
    id: 'off-seq',
    about: 'with new tabs rotating, a new tab opened after ttheme off opens in the terminal’s own colors too',
    async run(p) {
      p.config(': ${TTHEME_TAB_PALETTE:=seq}')
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.open()
      await p.look('new', { want: 'own' })
    },
  },
  {
    id: 'off-twice',
    about: 'ttheme off typed again while off keeps the terminal’s own colors in the tab',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.type(a, 'ttheme off')
      await p.look('again', { want: 'own' })
    },
  },
  {
    id: 'off-use',
    about:
      'a palette used while ttheme is off stays in its tab, and a tab opened after it opens in the terminal’s own colors, with no picture',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.look('used', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.open()
      await p.look('new', { want: 'own' })
    },
  },
  {
    id: 'off-behind',
    about: 'ttheme off typed in a tab that is not in front takes its picture off too',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.focus(a)
      await p.type(b, 'ttheme off')
      await p.focus(b)
      await p.look('back', { want: 'own' })
    },
  },
  {
    id: 'off-preview',
    about: 'after ttheme off, a tab preview passed over palettes in gets back the colors off gave it',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 't', 'o', 'm')
      await p.quit(a)
      await p.look('back', { want: 'own' })
    },
  },
  {
    id: 'off-idle',
    about:
      'ttheme off reaches a tab idle at its prompt behind the one that ran it at once, before it comes to the front',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      const b = await p.open()
      await p.type(b, 'ttheme off')
      await p.look('behind', { want: 'own', at: a })
    },
  },
  {
    id: 'off-busy',
    about: 'ttheme off typed in another tab takes the colors off a tab running a program once it comes to the front',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.launch(a, BUSY, 'busy>')
      const b = await p.open()
      await p.type(b, 'ttheme off')
      await p.focus(a)
      await p.look('busy', { want: 'own', busy: true })
    },
  },
  {
    id: 'off-pin',
    about: 'while ttheme is off, a pinned directory and a pinned host leave the tab in the terminal’s own colors',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      p.pinHost('teal', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.type(a, 'cd ~/work')
      await p.look('dir', { want: 'own' })
      await p.type(a, 'cd ~')
      await p.launch(a, 'ssh teal', 'remote>')
      await p.look('host', { want: 'own', busy: true })
      await p.keys(a, 'q')
      await p.back(a)
      await p.look('back', { want: 'own' })
    },
  },
  {
    id: 'on',
    about: 'ttheme on wears the default in this tab and new tabs, and a tab that went off takes it back at its focus',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme off')
      const b = await p.open()
      await p.type(b, 'ttheme on')
      await p.look('here', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
      await p.focus(a)
      await p.look('other', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'on-pin',
    about: 'ttheme on in a pinned directory wears the pin and not the default, and leaving the pin wears the default',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      await p.type(a, 'cd ~/work')
      await p.type(a, 'ttheme off')
      await p.type(a, 'ttheme on')
      await p.look('in', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.type(a, 'cd ~')
      await p.look('out', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
    },
  },
  {
    id: 'on-pin-plain',
    about:
      'ttheme on in a directory pinned to a palette without a picture wears the pin with no picture, as a tab that never went off does',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/vocaloid/hatsune-miku')
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.type(a, 'cd ~/work')
      await p.type(a, 'ttheme on')
      await p.look('in', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'on-pin-other',
    about:
      'a tab in a pinned directory that went off with ttheme off wears the pin again, not the default, once ttheme on reaches it',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'cd ~/work')
      await p.focus(a)
      await p.type(a, 'ttheme off')
      await p.focus(b)
      await p.look('off', { want: 'own' })
      await p.focus(a)
      await p.type(a, 'ttheme on')
      await p.focus(b)
      await p.look('on', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'focus',
    about: 'the picture follows the tab in front',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      const b = await p.open()
      await p.type(b, 'ttheme use izumi-konata')
      await p.focus(a)
      await p.look('a', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.focus(b)
      await p.look('b', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
    },
  },
  {
    id: 'focus-busy',
    about: 'the picture follows the tab in front while a program that takes focus reports runs in it',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      await p.type(a, 'cd ~/work')
      await p.launch(a, BUSY, 'busy>')
      const b = await p.open()
      await p.focus(a)
      await p.look('busy', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', busy: true })
      await p.focus(b)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'prompt-behind',
    about: 'a command that ends in a tab behind leaves the picture of the tab in front alone',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.launch(a, "printf 'wait>'; sleep 2", 'wait>')
      await p.open()
      await p.back(a)
      await p.look('front', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'program-reset',
    about:
      'a program that resets the tab’s colors on its way out, as nvim does its cursor, leaves the tab in its palette at the next prompt',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use ayanami-rei')
      await p.type(a, 'ttheme use hatsune-miku')
      await p.type(a, "print -n '\\e]112\\e\\\\\\e]111\\e\\\\'")
      await p.look('after', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'default-after-reset',
    about:
      'a tab painted with the default palette keeps all of it when another tab changes the default, after a program reset colors the tab could not tell from the default’s',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use izumi-konata')
      await p.type(a, "print -n '\\e]112\\e\\\\\\e]111\\e\\\\'")
      const b = await p.open()
      await p.type(b, 'ttheme default ayanami-rei')
      await p.focus(a)
      await p.look('kept', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
    },
  },
  {
    id: 'editor-terminal',
    about:
      'a shell in an editor’s terminal leaves the tab and its picture alone, and says why ttheme use does nothing there',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.type(a, 'clear; NVIM=/tmp/nvim.sock $SHELL -ic "ttheme use izumi-konata"')
      await p.look('after', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', text: true })
    },
  },
  {
    id: 'tmux',
    about:
      'inside a real tmux, ttheme use paints the terminal’s tab through tmux, and leaving tmux gives the tab back what its own shell wears',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use hatsune-miku')
      await p.launch(a, TMUX)
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.look('in', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.type(a, 'exit')
      await p.look('out', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'tmux-behind',
    about:
      'inside a real tmux, only the pane in front acts on a pin set in another tab, so a pane behind never repaints the terminal’s tab, and takes its pin once tmux brings it to the front',
    patient: true,
    async run(p) {
      const a = await p.open()
      await p.launch(a, TMUX)
      await p.type(a, 'mkdir -p ~/work && cd ~/work')
      await p.type(a, 'tmux split-window -c ~')
      await p.type(a, 'ttheme use hatsune-miku')
      const b = await p.open()
      await p.type(b, 'cd ~/work')
      await p.launch(b, 'ttheme pin')
      await p.keys(b, 'r', 'e', 'i', 'shift-enter')
      await p.asked(b, 'And below')
      await p.keys(b, 'enter')
      await p.back(b)
      await p.look('behind', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', at: a })
      await p.focus(a)
      await p.keys(a, '\x02', 'o')
      await p.look('pane', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei' })
    },
  },
  {
    id: 'preview-hover',
    about: 'preview repaints the tab as the cursor moves, and esc puts everything back',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a')
      await p.look('hover', {
        want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo',
        wears: false,
      })
      await p.quit(a)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'preview-esc',
    about: 'a tab that never painted still follows the default after preview opened in it and esc closed it',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a')
      await p.quit(a)
      const b = await p.open()
      await p.type(b, 'ttheme default ayanami-rei')
      await p.focus(a)
      await p.look('followed', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei', unpainted: true })
    },
  },
  {
    id: 'preview-default-same',
    about:
      'a tab that never painted still follows the default after preview’s Default picks the palette it already shows, hovers or not',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a', 'ctrl-u', 'k', 'o', 'n', 'a', 't', 'a', 'shift-enter')
      await p.asked(a, 'This tab')
      await p.keys(a, 'enter')
      await p.back(a)
      const b = await p.open()
      await p.type(b, 'ttheme default ayanami-rei')
      await p.focus(a)
      await p.look('followed', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei', unpainted: true })
    },
  },
  {
    id: 'preview-tab',
    about: 'shift+enter in preview asks where to keep the palette, and This tab keeps it for this tab',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a', 'shift-enter')
      await p.look('pick', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', wears: false })
      await p.keys(a, 'right', 'enter')
      await p.back(a)
      await p.look('kept', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'preview-tab-same',
    about:
      'This tab keeps for this tab the palette a tab that never painted already shows, so a new default leaves it, as ttheme use would',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'o', 'n', 'a', 't', 'a', 'shift-enter')
      await p.keys(a, 'right', 'enter')
      await p.back(a)
      await p.type(a, 'ttheme default hatsune-miku')
      await p.look('kept', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
    },
  },
  {
    id: 'preview-default',
    about: 'preview’s Default makes the palette the one new tabs open with',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'm', 'i', 'k', 'u', 'shift-enter')
      await p.asked(a, 'This tab')
      await p.keys(a, 'enter')
      await p.back(a)
      await p.look('here', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
    },
  },
  {
    id: 'preview-esc-arrow',
    about:
      'an arrow pressed right after the esc that closes preview reaches the prompt as a key, never as the text of its escape',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, '\x1b\x1b[B')
      await p.back(a)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, text: true })
    },
  },
  {
    id: 'off-preview-esc-arrow',
    about:
      'after ttheme off, an arrow pressed right after the esc that closes preview reaches the prompt as a key, though closing asks the terminal where the tab landed',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 't', 'o', 'm', 'esc', '\x1b\x1b[B')
      await p.back(a)
      await p.look('back', { want: 'own', text: 'wired' })
    },
  },
  {
    id: 'preview-enter-twice',
    about: 'an enter that reaches preview before its question is drawn does not answer it, so the default stays',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'm', 'i', 'k', 'u', '\x1b[13;2u\r')
      await p.asked(a, 'This tab')
      await p.quit(a)
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'preview-tune',
    about:
      'enter in preview opens the palette and its picture’s tuning beside the list, and esc leaves it all as it was',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a', 'enter')
      await p.expect(a, 'Palette')
      await p.look('tune', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', wears: false })
      await p.quit(a)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'preview-config',
    about: 'alt-c in preview opens the Config tab, where pgdn reaches Mode and its choices',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'alt-c', 'pgdn')
      await p.look('panel', {
        want: 'ttheme-project@ttheme/lucky-star/izumi-konata',
        unpainted: true,
        text: true,
        wears: false,
      })
      await p.quit(a)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'picture-drop',
    about: 'a picture dropped in one tab leaves every tab wearing that palette',
    where: CAPABILITIES.pictures,
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      const b = await p.open()
      await p.launch(b, 'ttheme')
      await p.keys(b, 'k', 'i', 't', 'a', 'enter')
      await p.expect(b, 'Palette')
      await p.keys(b, 'D', '1s')
      await p.quit(b)
      await p.look('here', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.focus(a)
      await p.look('other', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', picture: 'none' })
    },
  },
  {
    id: 'picture-tune',
    about: 'a picture tuned in one tab reaches every tab wearing that palette',
    where: CAPABILITIES.pictures,
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      const b = await p.open()
      await p.launch(b, 'ttheme')
      await p.keys(b, 'k', 'i', 't', 'a', 'enter')
      await p.expect(b, 'Palette')
      await p.keys(b, 'end', 'up', 'up', 'up', 'up', 'right', 'right', 'right', 's', '1s')
      await p.quit(b)
      await p.focus(a)
      await p.look('other', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', opacity: '0.22' })
    },
  },
  {
    id: 'pin',
    about: 'cd into a pinned directory repaints the tab, cd out puts the palette it wore back',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      await p.type(a, 'cd ~/work')
      await p.look('in', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.type(a, 'cd ~')
      await p.look('out', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'pin-default',
    about:
      'ttheme default typed in a directory pinned to the old default keeps the pin on the tab, and the tab knows it',
    async run(p) {
      p.pin('work', 'ttheme-project@ttheme/lucky-star/izumi-konata')
      const a = await p.open()
      await p.type(a, 'cd ~/work')
      await p.type(a, 'ttheme default ayanami-rei')
      await p.look('kept', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata' })
    },
  },
  {
    id: 'pin-preview',
    about:
      'a tab that never painted, pinning its directory from preview and then leaving it, follows the default again',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'mkdir -p ~/work && cd ~/work')
      await p.launch(a, 'ttheme pin')
      await p.keys(a, 'k', 'i', 't', 'a', 'shift-enter')
      await p.asked(a, 'And below')
      await p.keys(a, 'enter')
      await p.back(a)
      await p.look('pinned', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.type(a, 'cd ~')
      const b = await p.open()
      await p.type(b, 'ttheme default ayanami-rei')
      await p.focus(a)
      await p.look('followed', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei', unpainted: true })
    },
  },
  {
    id: 'pin-reach',
    about: 'a pin set or moved in another tab reaches a tab already in its directory once it comes to the front',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'mkdir -p ~/work && cd ~/work')
      const b = await p.open()
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      await p.focus(a)
      await p.look('pinned', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.focus(b)
      p.pin('work', 'ttheme-project@ttheme/vocaloid/hatsune-miku')
      await p.focus(a)
      await p.look('moved', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'ssh',
    about:
      'ssh to a pinned host repaints the tab while it runs, follows it to the front, and its prompt puts the palette back',
    async run(p) {
      p.pinHost('teal', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      const a = await p.open()
      await p.launch(a, 'ssh teal', 'remote>')
      await p.look('in', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', busy: true })
      await p.open()
      await p.focus(a)
      await p.look('front', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', busy: true })
      await p.keys(a, 'q')
      await p.back(a)
      await p.look('out', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'browse',
    about:
      'browse repaints the tab’s colors as the cursor moves over palettes, leaving its picture, and puts the tab back when it closes',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'tab')
      await p.expect(a, 'GitHub')
      await p.keys(a, 'k', 'i', 't', 'a')
      await p.look('hover', {
        want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo',
        picture: 'ttheme-project@ttheme/lucky-star/izumi-konata',
        wears: false,
      })
      await p.quit(a)
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'browse-follow',
    about: 'a tab that never painted still follows the default after the bare ttheme closed from its Browse tab',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'k', 'i', 't', 'a', 'tab')
      await p.expect(a, 'GitHub')
      await p.keys(a, 'm', 'i', 'k', 'u')
      await p.quit(a)
      const b = await p.open()
      await p.type(b, 'ttheme default ayanami-rei')
      await p.focus(a)
      await p.look('followed', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei', unpainted: true })
    },
  },
  {
    id: 'browse-reset',
    about:
      'a palette worn after browse repainted the tab survives a program that resets the tab’s colors, as one worn in a fresh tab does',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'tab')
      await p.expect(a, 'GitHub')
      await p.keys(a, 'k', 'i', 't', 'a')
      await p.quit(a)
      await p.type(a, 'ttheme use hatsune-miku')
      await p.type(a, "print -n '\\e]112\\e\\\\\\e]111\\e\\\\'")
      await p.look('after', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'hub-back',
    about:
      'the bare ttheme hands Browse the tab’s own palette whatever Preview shows, and Preview takes back the palette it showed, its picture with it, even when the switch left from a work’s row',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'k', 'o', 'n', 'up')
      await p.look('work', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', wears: false })
      await p.keys(a, 'tab')
      await p.expect(a, 'GitHub')
      await p.look('browse', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', wears: false })
      await p.keys(a, 'shift-tab')
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', wears: false })
      await p.keys(a, 'down')
      await p.look('row', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', wears: false })
      await p.keys(a, 'bs', 'bs', 'bs', 'r', 'e', 'i')
      await p.look('moved', { want: 'ttheme-project@ttheme/evangelion/ayanami-rei', wears: false })
      await p.quit(a)
      await p.look('closed', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'browse-back',
    about:
      'a palette hovered in the bare ttheme’s Browse tab leaves the tab once Preview takes the screen back, so a tab that never painted still follows the default after esc',
    async run(p) {
      const a = await p.open()
      await p.launch(a, 'ttheme', 'Browse')
      await p.keys(a, 'tab')
      await p.expect(a, 'GitHub')
      await p.keys(a, 'm', 'i', 'k', 'u')
      await p.keys(a, 'shift-tab')
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, wears: false })
      await p.quit(a)
      await p.look('closed', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'unwired',
    about:
      'in a terminal init never wired, a tab opens in its own colors and ttheme use still paints it — asking to wire it first where only the wiring can paint — with no picture, which only the wiring shows',
    unwired: true,
    async run(p) {
      const a = await p.open()
      await p.look('open', { want: 'own' })
      await p.answer(a, 'clear; ttheme use kita-ikuyo', 'now?', ['y'])
      await p.look('used', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', picture: 'none', text: true })
    },
  },
  {
    id: 'reach',
    about: 'a default set in this terminal reaches Ghostty when both are wired',
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const a = await p.open()
      await p.type(a, 'ttheme default hatsune-miku')
      await ghostty.open()
      await ghostty.look('ghostty', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
    },
  },
  {
    id: 'reach-picture',
    about: 'a picture tuned in this terminal reaches Ghostty when both are wired',
    where: CAPABILITIES.pictures,
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const a = await p.open()
      await p.launch(a, 'ttheme')
      await p.keys(a, 'k', 'i', 't', 'a', 'enter')
      await p.expect(a, 'Palette')
      await p.keys(a, 'end', 'up', 'up', 'up', 'up', 'right', 'right', 'right', 's', '1s')
      await p.quit(a)
      const g = await ghostty.open()
      await ghostty.type(g, 'ttheme use kita-ikuyo')
      await ghostty.look('ghostty', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', opacity: '0.22' })
    },
  },
  {
    id: 'off-beside',
    about:
      'ttheme off in this terminal takes the colors and the picture off a Ghostty tab idle at its prompt in a window beside it at once, before it comes to the front',
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const g = await ghostty.open()
      ghostty.leave()
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await ghostty.look('ghostty', { want: 'own', at: g })
    },
  },
  {
    id: 'default-beside',
    about:
      'ttheme default in this terminal reaches a Ghostty tab that never painted, in a window beside it, colors and picture, before it comes to the front',
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const g = await ghostty.open()
      ghostty.leave()
      const a = await p.open()
      await p.type(a, 'ttheme default kita-ikuyo')
      await Bun.sleep(1000)
      await ghostty.look('ghostty', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', at: g })
    },
  },
  {
    id: 'off-reach-busy',
    about:
      'ttheme off in this terminal takes the colors and the picture off a Ghostty tab running a program once it comes to the front',
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const g = await ghostty.open()
      await ghostty.launch(g, BUSY, 'busy>')
      const h = await ghostty.open()
      await ghostty.type(h, 'exit')
      await ghostty.focus(g)
      ghostty.leave()
      const a = await p.open()
      await p.type(a, 'ttheme off')
      await ghostty.focus(g)
      await Bun.sleep(1000)
      await ghostty.look('ghostty', { want: 'own', busy: true })
    },
  },
  {
    id: 'tone-reach',
    about: 'a palette tuned in another tab repaints a tab already wearing it once that tab comes to the front',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      const b = await p.open()
      await p.launch(b, 'ttheme edit kita-ikuyo', 'EDIT ')
      await p.keys(b, 'enter', 'up', 'up', 'up', 'enter', 's')
      await p.back(b)
      await p.focus(a)
      await p.look('tuned', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'preset',
    about:
      'ttheme preset reaches every tab: one that never painted follows the preset’s default palette, a painted tab keeps its palette, new tabs open with it, and ttheme preset default puts the old one back',
    async run(p) {
      await p.cli('preset', 'outside')
      await p.cli('default', 'hatsune-miku')
      await p.cli('preset', 'default')
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.type(b, 'ttheme preset outside')
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.focus(a)
      await p.look('unpainted', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
      await p.focus(a)
      await p.type(a, 'ttheme preset default')
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'preset-pin',
    about:
      'a tab in a folder only the preset pins wears that pin once ttheme preset switches to the preset, and the default palette once it switches back',
    async run(p) {
      await p.cli('preset', 'outside')
      await p.cli('preset', 'default')
      p.pin('work', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', 'outside')
      const a = await p.open()
      await p.type(a, 'cd ~/work')
      await p.look('default', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.type(a, 'ttheme preset outside')
      await p.look('pinned', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.type(a, 'ttheme preset default')
      await p.look('back', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
    },
  },
  {
    id: 'preset-config',
    about:
      'ttheme preset alone opens Config at its Preset row, and a preset chosen there switches every tab to it and gives the prompt back',
    async run(p) {
      await p.cli('preset', 'outside')
      await p.cli('default', 'hatsune-miku')
      await p.cli('preset', 'default')
      const a = await p.open()
      const b = await p.open()
      await p.launch(b, 'ttheme preset', 'CONFIG')
      await p.keys(b, 'right', 'enter')
      await p.back(b)
      await p.look('here', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
      await p.focus(a)
      await p.look('other', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku', unpainted: true })
    },
  },
  {
    id: 'pictures-off',
    about:
      'with Pictures off every palette shows without its picture: a new tab on the default palette and a painted tab alike',
    where: CAPABILITIES.pictures,
    async run(p) {
      p.config(': ${TTHEME_BG:=off}')
      await p.cli('sync')
      const a = await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, picture: 'none' })
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.look('used', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', picture: 'none' })
    },
  },
  {
    id: 'pictures-config',
    about: 'Pictures off saved in the Config tab takes the picture off every open tab, painted or not',
    where: CAPABILITIES.pictures,
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.launch(b, 'ttheme')
      await p.keys(b, 'alt-c', 'pgdn', 'down', 'down', 'right', 'enter', '1s')
      await p.quit(b)
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', picture: 'none' })
      await p.focus(a)
      await p.look('unpainted', {
        want: 'ttheme-project@ttheme/lucky-star/izumi-konata',
        unpainted: true,
        picture: 'none',
      })
    },
  },
  {
    id: 'pictures-back',
    about: 'Pictures on again in the Config tab gives a tab the picture it had before Pictures went off',
    where: CAPABILITIES.pictures,
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.launch(a, 'ttheme')
      await p.keys(a, 'alt-c', 'pgdn', 'down', 'down', 'right', 'enter', '1s', 'left', 'enter', '1s')
      await p.quit(a)
      await p.look('back', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
    },
  },
  {
    id: 'mode',
    about: 'light mode saved in the Config tab reaches every tab, painted or not, and new tabs',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      const c = await p.open()
      await p.type(c, 'ttheme use hatsune-miku')
      await p.launch(c, 'ttheme')
      await p.keys(c, 'alt-c', 'pgdn', 'left', 'enter', '1s')
      await p.quit(c)
      await p.look('here', { want: 'ttheme-project@ttheme/vocaloid/hatsune-miku' })
      await p.focus(b)
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo' })
      await p.focus(a)
      await p.look('unpainted', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, repaints: 0 })
    },
  },
  {
    id: 'mode-verb',
    about: 'a mode typed in a painted tab leaves that tab on its palette once the reload it set off is over',
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.type(a, 'ttheme light')
      await p.look('light', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'light' })
      await p.type(a, 'ttheme dark')
      await p.look('dark', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'dark' })
    },
  },
  {
    id: 'appear-fixed',
    about: "the system's appearance turning leaves a tab on its palette while the mode is fixed",
    async run(p) {
      const a = await p.open()
      await p.type(a, 'ttheme use kita-ikuyo')
      await p.appear('light')
      await p.look('light', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'dark' })
      await p.appear('dark')
      await p.look('dark', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'dark' })
    },
  },
  {
    id: 'system',
    about:
      'with the mode on system, the appearance a Ghostty tab hears at its prompt reaches every tab, painted or not, and new tabs, in every wired terminal',
    async run(p) {
      const ghostty = await p.wire('ghostty')
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.launch(b, 'ttheme')
      await p.keys(b, 'alt-c', 'pgdn', 'left', 'left', 'enter', '1s')
      await p.quit(b)
      const g = await ghostty.open()
      await ghostty.appear('light')
      await p.focus(b)
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'light' })
      await p.focus(a)
      await p.look('unpainted', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, repaints: 0 })
      await ghostty.look('ghostty', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', at: g })
      await p.focus(b)
      await ghostty.appear('dark')
      await ghostty.appear('light')
      await p.look('back', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'light' })
    },
  },
  {
    id: 'system-own',
    about:
      'with the mode on system and no Ghostty wired, the appearance the terminal itself hears reaches every tab, painted or not, and new tabs',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme use kita-ikuyo')
      await p.launch(b, 'ttheme')
      await p.keys(b, 'alt-c', 'pgdn', 'left', 'left', 'enter', '1s')
      await p.quit(b)
      await p.appear('light')
      await p.focus(b)
      await p.look('painted', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'light' })
      await p.focus(a)
      await p.look('unpainted', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true })
      await p.open()
      await p.look('new', { want: 'ttheme-project@ttheme/lucky-star/izumi-konata', unpainted: true, repaints: 0 })
      await p.focus(b)
      await p.appear('dark')
      await p.look('back', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', mode: 'dark' })
    },
  },
  {
    id: 'system-behind',
    about:
      'a job a tab runs in the background leaves the terminal alone: hearing the appearance before it notices a new default, the tab still follows both, and a job that asks the terminal gets no answer',
    where: (term) => term === REFERENCE,
    async run(p) {
      const ghostty = await p.wire('ghostty')
      p.config(': ${TTHEME_MODE:=system}')
      await p.cli('sync')
      const g = await ghostty.open()
      await p.cli('default', 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo')
      await ghostty.appear('light')
      await ghostty.type(g, ':')
      await ghostty.look('heard', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', at: g })
      await ghostty.type(g, '__tt_query_bg </dev/null >/dev/null 2>&1 &!')
      await ghostty.look('asked', { want: 'ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo', at: g })
    },
  },
  {
    id: 'palettes',
    about: 'a palette added in one tab can be worn in another',
    async run(p) {
      const a = await p.open()
      const b = await p.open()
      await p.type(b, 'ttheme add souryuu-asuka-langley')
      await p.focus(a)
      await p.type(a, 'ttheme use souryuu-asuka-langley')
      await p.look('added', { want: 'ttheme-project@ttheme/evangelion/souryuu-asuka-langley' })
    },
  },
]

const BY_ID = new Map(JOURNEYS.map((journey) => [journey.id, journey]))

export function walks(term: Term, fact: string): boolean {
  return BY_ID.get(fact.split('.')[0] ?? '')?.where?.(term) ?? true
}
