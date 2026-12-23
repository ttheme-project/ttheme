const PAGES = [{ href_matches: '/*' }, { not: { selector_matches: '[data-pick]' } }]

const RULES = [
  { where: { and: [...PAGES, { selector_matches: '[data-ahead]' }] }, eagerness: 'immediate' },
  { where: { and: PAGES }, eagerness: 'moderate' },
]

export const PRERENDER_RULES = JSON.stringify({ prerender: RULES })

export const PREFETCH_RULES = JSON.stringify({ prefetch: RULES })
