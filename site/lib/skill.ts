import held from '@/skill.json' with { type: 'json' }

export interface Skill {
  name: string
  description: string
  digest: string
  archive: string
}

const SKILLS = '/.well-known/agent-skills'

export const SKILLS_PATH = `${SKILLS}/index.json`

export const SKILL_ARCHIVE_PATH = `${SKILLS}/ttheme-palette.tar.gz`

export const skill = held as Skill | null

export function skillsIndex({ name, description, digest }: Skill): string {
  return JSON.stringify({
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [{ name, type: 'archive', description, url: SKILL_ARCHIVE_PATH, digest }],
  })
}
