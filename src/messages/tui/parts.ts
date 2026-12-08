export function contrastCheck(failing: number): string {
  return failing === 0
    ? 'Passes every contrast check'
    : `Fails ${failing} contrast ${failing === 1 ? 'check' : 'checks'}`
}

export function moreCount(count: number): string {
  return `${count} more`
}
