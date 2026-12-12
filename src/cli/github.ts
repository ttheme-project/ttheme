import { isRecord } from '../core/record.ts'
import { noRepositoryFacts } from '../messages/pages.ts'

export interface Found {
  full_name: string
  name: string
  description: string | null
  stargazers_count: number
  owner: { login: string }
  pushed_at: string
  license: { spdx_id: string } | null
}

export interface RepoFacts {
  stars: number
  pushedAt: string
}

export interface Contributor {
  login: string
  id: number
  type: string
}

function foundOne(raw: unknown): Found[] {
  if (!isRecord(raw) || !isRecord(raw.owner)) {
    return []
  }

  const { full_name, name, description, stargazers_count, pushed_at, license } = raw
  const login = raw.owner.login

  if (
    typeof full_name !== 'string' ||
    typeof name !== 'string' ||
    typeof stargazers_count !== 'number' ||
    typeof pushed_at !== 'string' ||
    typeof login !== 'string'
  ) {
    return []
  }

  return [
    {
      full_name,
      name,
      description: typeof description === 'string' ? description : null,
      stargazers_count,
      owner: { login },
      pushed_at,
      license: isRecord(license) && typeof license.spdx_id === 'string' ? { spdx_id: license.spdx_id } : null,
    },
  ]
}

export function foundIn(answer: unknown): Found[] {
  return isRecord(answer) && Array.isArray(answer.items) ? answer.items.flatMap(foundOne) : []
}

export function factsIn(answer: unknown): RepoFacts {
  if (!isRecord(answer) || typeof answer.stargazers_count !== 'number' || typeof answer.pushed_at !== 'string') {
    throw new Error(noRepositoryFacts())
  }

  return { stars: answer.stargazers_count, pushedAt: answer.pushed_at.slice(0, 10) }
}

function contributorOne(raw: unknown): Contributor[] {
  if (!isRecord(raw) || typeof raw.login !== 'string' || typeof raw.id !== 'number' || typeof raw.type !== 'string') {
    return []
  }

  return [{ login: raw.login, id: raw.id, type: raw.type }]
}

export function contributorsIn(answer: unknown): Contributor[] {
  return Array.isArray(answer) ? answer.flatMap(contributorOne) : []
}
