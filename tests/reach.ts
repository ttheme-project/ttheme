import { spawnSync } from 'node:child_process'
import { relative, resolve } from 'node:path'
import { Glob } from 'bun'

const EVERYTHING = [
  /^mise\.toml$/,
  /^\.github\/workflows\/ci\.yml$/,
  /^\.github\/actions\//,
  /^bunfig\.toml$/,
  /^tests\/reach\.ts$/,
  /^tests\/selected\.zsh$/,
  /^tests\/lane$/,
]

interface TaskInfo {
  dir: string
  sources: string[]
  depends: string[]
  run: string[]
}

function output(command: string, args: string[]): string {
  const ran = spawnSync(command, args, { encoding: 'utf8' })

  if (ran.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${ran.stderr.trim()}`)
  }

  return ran.stdout
}

function infoOf(task: string): TaskInfo {
  const read = JSON.parse(output('mise', ['tasks', 'info', task, '--json'])) as Partial<TaskInfo>

  return { dir: read.dir ?? '.', sources: read.sources ?? [], depends: read.depends ?? [], run: read.run ?? [] }
}

function leaves(task: string): string[] {
  const info = infoOf(task)

  return info.run.length === 0 && info.depends.length > 0 ? info.depends.flatMap((name) => leaves(name)) : [task]
}

function reaches(info: TaskInfo, root: string, file: string): boolean {
  const path = relative(info.dir, resolve(root, file))
  const kept = info.sources.filter((source) => !source.startsWith('!')).map((source) => new Glob(source))
  const dropped = info.sources.filter((source) => source.startsWith('!')).map((source) => new Glob(source.slice(1)))

  return kept.some((glob) => glob.match(path)) && !dropped.some((glob) => glob.match(path))
}

const [base, ...tasks] = process.argv.slice(2)

if (!base || tasks.length === 0) {
  console.error('usage: bun tests/reach.ts <base commit> <task>… — prints each task whose sources this diff touches')
  process.exit(2)
}

const root = output('git', ['rev-parse', '--show-toplevel']).trim()
const changed = output('git', ['diff', '--no-renames', '--name-only', base, 'HEAD']).split('\n').filter(Boolean)
const everything = changed.find((file) => EVERYTHING.some((pattern) => pattern.test(file)))

for (const task of [...new Set(tasks.flatMap((name) => leaves(name)))]) {
  const info = infoOf(task)
  const touched = changed.find((file) => reaches(info, root, file))

  if (everything) {
    console.error(`reach: ${task} runs: ${everything} changed, which reruns every task`)
    console.log(task)
  } else if (info.sources.length === 0) {
    console.error(`reach: ${task} runs: it names no sources`)
    console.log(task)
  } else if (touched) {
    console.error(`reach: ${task} runs: ${touched} is among its sources`)
    console.log(task)
  } else {
    console.error(`reach: ${task} skips: none of the ${changed.length} changed files is among its sources`)
  }
}
