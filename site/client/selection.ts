import { SELECTED, UNSELECTED } from '@/lib/selection'

const root = document.documentElement

function selected(): boolean {
  const field = document.activeElement

  return (
    getSelection()?.isCollapsed === false ||
    ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) &&
      field.selectionStart !== field.selectionEnd)
  )
}

export function selecting() {
  if (!root.hasAttribute(UNSELECTED)) return
  root.removeAttribute(UNSELECTED)
  root.setAttribute(SELECTED, '')
}

export function deselected() {
  if (!root.hasAttribute(SELECTED) || selected()) return
  root.removeAttribute(SELECTED)
  root.setAttribute(UNSELECTED, '')
}
