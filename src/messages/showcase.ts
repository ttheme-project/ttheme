export function skippedUnread(source: string, why: string): string {
  return `showcase: skipped ${source}, ${why}`
}

export function skippedTooMany(source: string, size: number): string {
  return `showcase: skipped ${source}, its ${size} palettes and works do not fit the listing`
}

export function skippedTooLarge(source: string, kilobytes: number): string {
  return `showcase: skipped ${source}, its ${kilobytes} KB do not fit the listing`
}
