export function bothChanged(own: string, parent: string | undefined, changes: readonly string[]): string {
  return `${own} and ${parent} both changed ${changes.join('; ')}, \`ttheme edit ${own}\` picks between them`
}

export function changedToo(parent: string, slots: readonly (string | undefined)[]): string {
  return `${parent} changed ${slots.join(', ')} too, r takes its color and s saves what you pick`
}
