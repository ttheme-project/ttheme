export function indexKept(why: string): string {
  return `pages: the marketplace index keeps the published copy, ${why}`
}

export function starsKept(why: string): string {
  return `pages: stars.json keeps the published copy, ${why}`
}

export function noRepositoryFacts(): string {
  return "GitHub answered without the repository's stars or last push"
}

export function noStars(why: string): string {
  return `pages: no stars.json, ${why}`
}
