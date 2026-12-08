type Scope = 'palette' | 'work'

export function originalsRule(): string {
  return '── Originals ─────────────'
}

export function selectAll(count: string): string {
  return `Select all ${count}`
}

export function pickAtLeastOne(scope: Scope): string {
  return `Pick at least one ${scope}`
}

export function title(scope: Scope): string {
  return scope === 'work' ? 'Works' : 'Palettes'
}

export function picked(count: number): string {
  return `${count} picked`
}

export function cancelled(): string {
  return 'cancelled'
}

export function search(example: string): string {
  return `Search…${example ? ` e.g. ${example}` : ''}`
}

export function noMatch(scope: Scope, typed: string): string {
  return `No ${scope === 'work' ? 'works' : 'palettes'} match '${typed}'`
}

export function keys(scope: Scope, go: string | undefined): string {
  const fold = scope === 'work' ? '' : '   ←→ fold'

  return `↑↓ move${fold}   space pick   type to filter   enter ${go ?? (scope === 'work' ? 'continue' : 'install')}   esc cancel`
}
