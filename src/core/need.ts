export function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`${what} is missing`)
  }

  return value
}

export function holds(values: { readonly length: number }, count: number, what: string): void {
  if (values.length < count) {
    throw new Error(`${what} holds ${values.length} values where ${count} are read`)
  }
}
