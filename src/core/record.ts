export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function recordAt(value: unknown, key: string): Record<string, unknown> | undefined {
  const found = isRecord(value) ? value[key] : undefined

  return isRecord(found) ? found : undefined
}

export function listAt(value: unknown, key: string): unknown[] {
  const found = isRecord(value) ? value[key] : value

  return Array.isArray(found) ? found : []
}

export function textAt(value: unknown, key: string): string | undefined {
  const found = isRecord(value) ? value[key] : undefined

  return typeof found === 'string' ? found : undefined
}
