import { need } from '../../core/need.ts'
import type { Colors } from '../../core/seeds.ts'
import { BASE, slotLabel } from '../../core/slots.ts'
import { cells } from '../../core/text.ts'
import { menuItems, menuTitle, placeGround, placesKeys, placesTitle, placeText } from '../../messages/tui/builder.ts'
import { fit } from '../ansi.ts'
import { capped } from '../keycaps.ts'
import { MARKS, open, type Paint } from '../style.ts'
import { cover } from '../zones.ts'
import { type Cellrow, crop, drawn, type Piece } from './cells.ts'
import type { Editing } from './model.ts'
import type { EditorSpot } from './paint.ts'
import { PICKER_COL } from './picker.ts'
import type { Modal } from './types.ts'

export const POPOVER = 37

function popupInks(p: Paint, ui: Colors) {
  const base = p.color ? `${p.bg(ui.background)}${p.fg(ui.foreground)}` : ''

  return {
    base,
    dim: p.color ? `${base}${open('dim')}` : '',
    lit: p.color ? `${base}${p.bg(ui.selection)}${p.fg(ui.foreground)}` : '',
    warn: p.color ? `${base}${open('warn')}` : '',
    bold: p.color ? `${base}${open('bold')}` : '',
  }
}

export function popoverRows(e: Editing, p: Paint, ui: Colors, width: number): Cellrow[] | undefined {
  const here = e.slotsHere()

  if (!here) {
    return undefined
  }

  const ink = popupInks(p, ui)
  const edge = (text: string): Piece => ({ text, sgr: ink.dim })
  const top = `┌ ${placesTitle()} `
  const shut = fit(`└ ${capped(placesKeys())} `, width - 1, false)
  const slots: [string, number][] = [[placeText(), here.text]]
  const missed = e.misses()
  const room = width - 15
  const name = Math.min(14, room)
  const tail = room - name

  if (here.ground !== here.text) {
    slots.push([placeGround(), here.ground])
  }

  const rows: Cellrow[] = [
    [edge(`${top}${'─'.repeat(Math.max(0, width - cells(top) - 1))}┐`)],
    ...slots.map(([label, slot]): Cellrow => {
      const target: EditorSpot = { kind: 'place', slot }
      const hex = need(e.shown()[slot], 'the shown color of a slot')
      const about = slot < BASE.length ? '' : slotLabel(slot).about

      return [
        { text: '│ ', sgr: ink.dim, target },
        { text: label.padEnd(7), sgr: ink.dim, target, lit: ink.lit },
        {
          text: MARKS.swatch,
          sgr: p.color ? `${ink.base}${p.fg(hex)}` : '',
          target,
          lit: p.color ? `${ink.lit}${p.fg(hex)}` : '',
        },
        { text: ' ', sgr: ink.base, target, lit: ink.lit },
        { text: slotLabel(slot).name.slice(0, name).padEnd(name), sgr: ink.base, target, lit: ink.lit },
        { text: e.changed(slot) ? MARKS.on : ' ', sgr: ink.warn, target, lit: ink.lit },
        { text: missed.has(slot) ? MARKS.miss : ' ', sgr: ink.bold, target, lit: ink.lit },
        { text: (tail > about.length ? ` ${about}` : '').padEnd(tail), sgr: ink.dim, target, lit: ink.lit },
        { text: ' │', sgr: ink.dim, target },
      ]
    }),
    [edge(`${shut}${'─'.repeat(Math.max(0, width - cells(shut) - 1))}┘`)],
  ]

  return rows.map((row) => crop(row, 0, width))
}

export function menuRows({ menu, entry }: Modal & { kind: 'menu' }, p: Paint, ui: Colors): Cellrow[] {
  const items = menuItems(menu)
  const width = 24
  const ink = popupInks(p, ui)
  const title = `${menuTitle(menu)} `

  return [
    [{ text: `┌ ${title}${'─'.repeat(Math.max(0, width - 3 - title.length))}┐`, sgr: ink.dim }],
    ...items.map((item, index): Cellrow => {
      const here = index === entry
      const target: EditorSpot = { kind: 'entry', index }

      return [
        { text: '│', sgr: ink.dim },
        {
          text: ` ${here ? MARKS.gutter : ' '} ${item.padEnd(width - 6)}`,
          sgr: here && p.color ? `${ink.lit}${open('bold')}` : ink.base,
          target,
          ...(p.color && !here ? { lit: ink.lit } : {}),
        },
        { text: '│', sgr: ink.dim },
      ]
    }),
    [{ text: `└${'─'.repeat(width - 2)}┘`, sgr: ink.dim }],
  ]
}

export function withMenu(lines: string[], menu: Cellrow[], actions: number, color: boolean): string[] {
  const below = actions + 1 + menu.length <= lines.length
  const first = below ? actions + 1 : Math.max(0, actions - menu.length)
  const out = [...lines]

  menu.forEach((row, i) => {
    const current = out[first + i]

    if (current !== undefined) {
      out[first + i] = cover(current, PICKER_COL, drawn(row, color))
    }
  })

  return out
}
