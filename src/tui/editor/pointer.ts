import { type Help, isHelpSpot } from '../help.ts'
import type { Mouse } from '../keys.ts'
import { type Hit, spotOf } from '../zones.ts'
import type { Editing } from './model.ts'
import { type EditorSpot, isEditorSpot } from './paint.ts'
import { onBase, planeAt } from './picker.ts'

const PICKER_KEYS = new Set(['tab', 'a', '#', 'l', 'u', 'r', 'enter', 'esc'])
const PICKER_SPOTS = new Set(['picker', 'plane', 'bar', 'channel', 'format', 'scope', 'open', 'slot'])

const KEEPS_INSPECT = new Set(['run', 'place', 'key'])

function closesPicker(target: EditorSpot | undefined): boolean {
  if (!target) {
    return true
  }

  return target.kind === 'key' ? !PICKER_KEYS.has(target.key) : !PICKER_SPOTS.has(target.kind)
}

function pointHelp(e: Editing, help: Help, hit: Hit | undefined, event: Mouse): void {
  const target = spotOf(hit, isEditorSpot) ?? spotOf(hit, isHelpSpot)

  if (event.action === 'wheel') {
    help.wheel(event.wheel)
  } else if (event.action === 'press' && event.button === 'left' && target?.kind === 'topic') {
    help.point(target.index)
  } else if (event.action === 'release' && target?.kind === 'key' && hit?.inside) {
    e.press(target.key)
  } else if (event.action === 'release' && target?.kind === 'topic') {
    if (hit?.inside && event.count >= 2 && help.point(target.index)) {
      e.press('enter')
    }
  } else if (event.action === 'release' && target?.kind !== 'help') {
    e.closeHelp()
  }
}

export function reaches(e: Editing, target: EditorSpot | undefined): boolean {
  switch (e.modal?.kind) {
    case 'quit':
      return target?.kind === 'key'
    case 'type':
      return target?.kind === 'key' || target?.kind === 'format'
    case 'open':
      return target?.kind === 'key' || target?.kind === 'choice'
    case 'menu':
      return target?.kind === 'key' || target?.kind === 'entry'
    default:
      return true
  }
}

export function pointEditor(e: Editing, hit: Hit | undefined, event: Mouse): void {
  if (e.modal?.kind === 'help') {
    pointHelp(e, e.modal.help, hit, event)

    return
  }

  if (event.action === 'wheel') {
    if (!event.sideways) {
      e.scroll(event.wheel)
    }

    return
  }

  if ((event.action === 'press' || event.action === 'drag') && event.button !== 'left') {
    return
  }

  const target = spotOf(hit, isEditorSpot)

  if (event.action === 'press' && e.mode === 'tune' && e.roomy && closesPicker(target)) {
    e.dismiss()
  }

  if (event.action === 'press' && e.layer() === 'inspect' && !KEEPS_INSPECT.has(target?.kind ?? '')) {
    e.closeInspect()

    return
  }

  if (!hit || !target || !reaches(e, target)) {
    return
  }

  const along = hit.width > 1 ? (hit.exact.x - 0.5) / (hit.width - 1) : 0

  if (event.action === 'release') {
    if (!hit.inside) {
      return
    }

    if (target.kind === 'key') {
      e.press(target.key)
    } else if (target.kind === 'entry') {
      e.choose(target.index)
    } else if (event.count === 2 && target.kind === 'slot' && e.mode === 'list') {
      e.press('enter')
    } else if (event.count === 2 && target.kind === 'choice' && e.modal?.kind === 'open') {
      e.press('enter')
    }

    return
  }

  if (event.action === 'press') {
    e.touch()
  }

  if ((target.kind === 'plane' || target.kind === 'bar') && event.action === 'press') {
    if (e.mode === 'tune' && e.roomy && onBase(e, target, hit.x, hit.width)) {
      e.press('r')

      return
    }
  }

  if (target.kind === 'plane') {
    const at = planeAt(target.row + hit.exact.y, target.rows, hit.exact.x, hit.width, e.lchAt(e.slot()).h)
    e.plane(at.lightness, at.chroma)
  } else if (target.kind === 'bar') {
    e.slide(target.channel, along)
  } else if (target.kind === 'seed') {
    e.sow(target.field, along)
  } else if (event.action !== 'press') {
    return
  } else if (target.kind === 'slot') {
    e.select(target.slot)
  } else if (target.kind === 'open' || target.kind === 'place') {
    e.openSlot(target.slot)
  } else if (target.kind === 'version') {
    e.takeVersion(target.index)
  } else if (target.kind === 'run') {
    e.point(target.spot)
  } else if (target.kind === 'entry') {
    e.entryTo(target.index)
  } else if (target.kind === 'format') {
    e.formatTo(target.format)
  } else if (target.kind === 'channel') {
    e.grip(target.channel)
  } else if (target.kind === 'scope') {
    e.scopeTo(target.scope)
  } else if (target.kind === 'choice') {
    e.pickTo(target.index)
  } else if (target.kind === 'field') {
    e.fieldTo(target.field)
  } else if (target.kind === 'view') {
    e.viewTo(target.view)
  } else if (target.kind === 'scene') {
    e.sceneTo(target.scene)
  }
}
