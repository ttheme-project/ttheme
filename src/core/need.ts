export function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) {
    throw new Error(`${what} is missing`)
  }

  return value
}

export function byteAt(values: Uint8Array, index: number): number {
  const value = values[index]

  if (value === undefined) {
    throw new Error(`byte ${index} of ${values.length} is missing`)
  }

  return value
}

export function floatAt(values: Float32Array, index: number): number {
  const value = values[index]

  if (value === undefined) {
    throw new Error(`sample ${index} of ${values.length} is missing`)
  }

  return value
}

export function doubleAt(values: Float64Array, index: number): number {
  const value = values[index]

  if (value === undefined) {
    throw new Error(`value ${index} of ${values.length} is missing`)
  }

  return value
}

export function intAt(values: Int32Array, index: number): number {
  const value = values[index]

  if (value === undefined) {
    throw new Error(`index ${index} of ${values.length} is missing`)
  }

  return value
}

export function wordAt(values: Uint32Array, index: number): number {
  const value = values[index]

  if (value === undefined) {
    throw new Error(`word ${index} of ${values.length} is missing`)
  }

  return value
}
