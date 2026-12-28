import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { REPO_URL } from '@/lib/gallery'
import type { Skill } from '@/lib/skill'
import { textAt } from '../src/core/record.ts'
import { untar } from '../src/core/tarball.ts'
import { SKILL } from '../src/store/agent-skills.ts'
import { reach } from '../src/store/available.ts'

const RELEASED = `${REPO_URL}/releases/latest/download/${SKILL}.tar.gz`

const BLOCK = 512

const PATH_MOST = 100

function headerOf(path: string, size: number): Buffer {
  if (Buffer.byteLength(path) > PATH_MOST) throw new Error(`${path} is too long a path for the skill's archive`)

  const header = Buffer.alloc(BLOCK)
  header.write(path, 0)
  header.write('0000644\0', 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(`${size.toString(8).padStart(11, '0')}\0`, 124)
  header.write('00000000000\0', 136)
  header.write(' '.repeat(8), 148)
  header.write('0', 156)
  header.write('ustar\x0000', 257)

  const sum = header.reduce((total, byte) => total + byte, 0)
  header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148)

  return header
}

function packed(files: ReadonlyMap<string, Uint8Array>): Buffer {
  const parts = [...files]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([path, data]) => [headerOf(path, data.length), data, Buffer.alloc(-data.length & (BLOCK - 1))])

  return gzipSync(Buffer.concat([...parts, Buffer.alloc(BLOCK * 2)]), { level: 0 })
}

function describedIn(text: string): string {
  const [, front = ''] = /^---\n([\s\S]*?)\n---\n/.exec(text) ?? []
  const said: unknown = Bun.YAML.parse(front)
  const description = textAt(said, 'description')

  if (textAt(said, 'name') !== SKILL || !description) throw new Error(`its SKILL.md does not describe ${SKILL}`)

  return description
}

export async function releasedSkill(): Promise<Skill> {
  const files = untar(await (await reach(RELEASED, 15000)).bytes())
  const description = describedIn(new TextDecoder().decode(files.get('SKILL.md')))
  const archive = packed(files)

  return {
    name: SKILL,
    description,
    digest: `sha256:${createHash('sha256').update(archive).digest('hex')}`,
    archive: archive.toString('base64'),
  }
}
