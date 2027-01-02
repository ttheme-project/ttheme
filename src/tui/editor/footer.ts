import { BASE } from '../../core/slots.ts'
import {
  beforeFoot,
  inspectFoot,
  listFoot,
  listView,
  menuBadge,
  menuFoot,
  openFoot,
  quitFoot,
  seedsFoot,
  tuneFoot,
  tuneJump,
  tuneRatio,
  typeFoot,
} from '../../messages/tui/editor-screen.ts'
import { barLine, type Hint, toned } from '../bar.ts'
import { tipsBar } from '../help.ts'
import { MARKS, type Paint } from '../style.ts'
import type { Editing } from './model.ts'
import { CONTRAST } from './tuning.ts'
import type { Modal } from './types.ts'

const KEEP = ['s', 'g', 'a', 'i']
const QUITTING = ['y', 'n']

interface Foot {
  badge: string
  lead?: string
  keys: Hint[]
  right: Hint
}

function askFoot(p: Paint, modal: Exclude<Modal, { kind: 'help' } | { kind: 'keys' }>): Foot {
  switch (modal.kind) {
    case 'quit':
      return {
        badge: quitFoot.badge,
        lead: quitFoot.lead,
        keys: [
          ['←→', quitFoot.choose],
          ['enter', quitFoot.confirm],
          ['y', quitFoot.apply],
          ['n', quitFoot.discard],
        ],
        right: ['esc', quitFoot.keep],
      }
    case 'type':
      return {
        badge: typeFoot.badge,
        lead: p.dim(typeFoot.lead),
        keys: [
          ['enter', typeFoot.set],
          ['ctrl+u', typeFoot.clear],
        ],
        right: ['esc', typeFoot.back],
      }
    case 'open':
      return {
        badge: openFoot.badge,
        keys: [
          ['↑↓', openFoot.palette],
          ['a-z', openFoot.filter],
          ['enter', openFoot.take],
        ],
        right: ['esc', openFoot.close],
      }
    case 'menu':
      return {
        badge: menuBadge(modal.menu === 'export'),
        keys: [
          ['↑↓', menuFoot.move],
          ['enter', menuFoot.choose],
        ],
        right: ['esc', menuFoot.close],
      }
  }
}

function groundFoot(e: Editing): Foot {
  switch (e.under()) {
    case 'before':
      return {
        badge: beforeFoot.badge,
        lead: beforeFoot.lead,
        keys: [['space', beforeFoot.yours]],
        right: ['esc', beforeFoot.back],
      }
    case 'seeds':
      return {
        badge: seedsFoot.badge,
        keys: [
          ['↑↓', seedsFoot.move],
          ['←→', seedsFoot.change],
          ['shift+←→', seedsFoot.five],
          ['enter', seedsFoot.tune],
          ...(e.undoable() ? ([['u', tuneFoot.undo]] as Hint[]) : []),
          ['o', seedsFoot.open],
          ['p', seedsFoot.find],
          ['?', seedsFoot.keys],
        ],
        right: ['esc', seedsFoot.cancel],
      }
    case 'tune':
      return {
        badge: tuneFoot.badge,
        keys: [
          ['↑↓', 'L'],
          ['←→', tuneRatio(e.channel === CONTRAST)],
          ['shift+←→', 'H'],
          ['u', tuneFoot.undo],
          ['r', tuneFoot.reset],
          ['tab', MARKS.contrast],
          ...(e.slot() >= BASE.length ? ([['a', tuneFoot.scope]] as Hint[]) : []),
          [e.channel === CONTRAST ? '1-9' : '0-9', tuneJump(e.channel === CONTRAST)],
          ['#', tuneFoot.type],
          ['enter', tuneFoot.keep],
        ],
        right: ['esc', tuneFoot.cancel],
      }
    case 'inspect':
      return {
        badge: inspectFoot.badge,
        keys: [
          ['←→↑↓', inspectFoot.move],
          ['shift+←→', inspectFoot.tab],
          ['enter', inspectFoot.go],
          ['i', inspectFoot.back],
        ],
        right: ['esc', inspectFoot.back],
      }
    case 'list':
      return {
        badge: listFoot.badge,
        keys: [
          ['↑↓', listFoot.move],
          ['←→', listFoot.side],
          ['enter', listFoot.tune],
          ['#', listFoot.type],
          ['g', listView(e.view === 'slot')],
          ['p', listFoot.find],
          ['s', listFoot.apply],
          ...(e.undoable() ? ([['u', tuneFoot.undo]] as Hint[]) : []),
          ['?', listFoot.keys],
        ],
        right: ['esc', listFoot.cancel],
      }
  }
}

export function footer(p: Paint, e: Editing, width: number): string {
  const modal = e.modal

  if (modal?.kind === 'help') {
    return barLine(p, modal.help.bar(listFoot.badge), width)
  }

  if (modal?.kind === 'keys') {
    return barLine(p, tipsBar(listFoot.badge), width)
  }

  const foot = modal ? askFoot(p, modal) : groundFoot(e)
  const keys = foot.keys.filter(([key]) => (e.options.find || key !== 'p') && (e.roomy || key !== 'i'))
  const lead = e.notice ? toned(p, e.noticeTone, e.notice) : (foot.lead ?? '')
  const keep = modal?.kind === 'quit' ? QUITTING : KEEP

  return barLine(p, { badge: foot.badge, lead, keys, right: foot.right, keep }, width)
}
