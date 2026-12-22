function weightOf(ranges: readonly string[][], names: readonly string[]): number {
  for (const name of names) {
    const found = ranges.find(([range]) => range === name)

    if (!found) continue
    const quality = found.find((part) => part.startsWith('q='))

    return quality ? Number.parseFloat(quality.slice(2)) || 0 : 1
  }

  return 0
}

export function prefersMarkdown(accept: string | null): boolean {
  const ranges = (accept ?? '').split(',').map((range) => range.split(';').map((part) => part.trim().toLowerCase()))
  const markdown = weightOf(ranges, ['text/markdown'])

  return markdown > 0 && markdown >= weightOf(ranges, ['text/html', 'text/*', '*/*'])
}
