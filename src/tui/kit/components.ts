import type { Action } from './action.ts'
import type { Component, Item } from './component.ts'

export interface Listing {
  value(): string
  items(): readonly Item[]
}

export interface Described {
  value?: string
  text?: string
  items?: () => readonly Item[]
  seek?: readonly string[]
}

export function listbox(id: string, list: Listing, actions: readonly Action[], described: Described = {}): Component {
  return { id, role: 'listbox', value: list.value(), items: () => list.items(), actions, ...described }
}

export function dialog(id: string, actions: readonly Action[], described: Described = {}): Component {
  return { id, role: 'dialog', actions, ...described }
}

export function form(id: string, actions: readonly Action[], described: Described = {}): Component {
  return { id, role: 'form', actions, ...described }
}

export function textbox(id: string, text: string, actions: readonly Action[], described: Described = {}): Component {
  return { id, role: 'textbox', text, actions, ...described }
}

export type Choosing = 'radiogroup' | 'group' | 'switch' | 'spinbutton'

export function chooser(
  id: string,
  role: Choosing,
  list: Listing,
  actions: readonly Action[],
  described: Described = {},
): Component {
  return { id, role, value: list.value(), items: () => list.items(), actions, ...described }
}
