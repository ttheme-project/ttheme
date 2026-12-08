const LABEL_WIDTH = 18
const LEAST_GAP = 2

export function row(label: string, text: string): string {
  return `${label}${' '.repeat(Math.max(LEAST_GAP, LABEL_WIDTH - label.length))}${text}`
}
