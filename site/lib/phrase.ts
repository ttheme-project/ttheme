export interface Phrase {
  texts: readonly string[]
  names: readonly string[]
}

export function phrase(texts: TemplateStringsArray, ...names: string[]): Phrase {
  return { texts: [...texts], names }
}

export function plain(text: string): Phrase {
  return { texts: [text], names: [] }
}

export function around(before: string, name: string, after = ''): Phrase {
  return { texts: [before, after], names: [name] }
}
