import { homedir } from 'node:os'
import { Cancelled } from '../../core/cancelled.ts'
import type { Setting } from '../../core/mode.ts'
import { type Terminal, terminalName, WIRED, type Wired } from '../../core/terminals.ts'
import * as msg from '../../messages/install.ts'
import {
  type AgentHomes,
  agentHomes,
  detectedSkill,
  heldElsewhere,
  offeredSkills,
  SKILL,
  SKILL_LABELS,
  skillPath,
  type SkillTarget,
} from '../../store/agent-skills.ts'
import type { Host } from '../../store/host.ts'
import { type Installed, type Question, QUESTIONS } from '../../store/installed.ts'
import { homesOf } from '../../store/paths.ts'
import { CONFIG_SETTINGS } from '../../store/wiring.ts'
import { tilde } from '../../terminals/common.ts'
import { WIRINGS } from '../../terminals/index.ts'
import { settingsFor, tabsOnlyName } from '../../terminals/terminal.ts'
import { cap } from '../../tui/keycaps.ts'
import { advise } from '../../tui/notice.ts'
import * as p from '../ask.ts'
import { type InitPaths, installedState } from './plan.ts'

export function accepted<T>(value: T | typeof p.CANCEL_SYMBOL): T {
  if (p.isCancel(value)) {
    p.cancel(msg.nothingChanged())
    throw new Cancelled()
  }

  return value
}

export function offered(paths: InitPaths, host: Host): Wired[] {
  return WIRED.filter((id) => WIRINGS[id].offered(paths, host))
}

export async function askTerminals(
  detected: Terminal,
  preselected: Wired[],
  choices: readonly Wired[],
): Promise<Wired[]> {
  const own = tabsOnlyName(detected)

  return accepted(
    await p.multiselect({
      message: msg.wireWhich(own),
      options: choices.map((t) => ({
        value: t,
        label: terminalName(t),
        hint: t === detected ? msg.detectedHint() : undefined,
      })),
      initialValues: preselected,
      required: own === undefined,
    }),
  )
}

export function answeredBefore(state: Installed | undefined): readonly Question[] {
  return state ? (state.answered ?? QUESTIONS) : []
}

export function unanswered(known: readonly Question[], offeredSkills: readonly SkillTarget[]): Question[] {
  return QUESTIONS.filter(
    (question) => !known.includes(question) && (question !== 'skills' || offeredSkills.length > 0),
  )
}

export function tellQuestions(): void {
  const state = installedState(homesOf())

  if (!state) {
    return
  }

  const agents = agentHomes(homedir(), process.env)

  if (unanswered(answeredBefore(state), skillsOffered(agents, state.skills ?? [])).length > 0) {
    advise([msg.newQuestions()])
  }
}

export function skillsOffered(agents: AgentHomes, ours: readonly SkillTarget[]): SkillTarget[] {
  return offeredSkills(agents).filter((target) => !heldElsewhere(target, agents, ours))
}

export async function askSkills(
  agents: AgentHomes,
  ours: readonly SkillTarget[],
  offered: readonly SkillTarget[],
): Promise<SkillTarget[]> {
  const detected = detectedSkill(process.env)

  return accepted(
    await p.multiselect<SkillTarget>({
      message: msg.addSkill(SKILL),
      options: offered.map((target) => ({
        value: target,
        label: SKILL_LABELS[target],
        hint: tilde(skillPath(target, agents), agents.home),
      })),
      initialValues: offered.filter((target) => (ours.length > 0 ? ours.includes(target) : target === detected)),
      required: false,
    }),
  )
}

export function startingMode(
  offered: readonly Setting[],
  was: Setting,
  again: boolean,
  leans = true,
): Setting | undefined {
  if (again && offered.includes(was)) {
    return was
  }

  const fresh = CONFIG_SETTINGS.TTHEME_MODE.fresh

  return offered.includes(fresh) && leans ? fresh : offered.includes(was) ? was : undefined
}

export async function askMode(terminals: readonly Wired[], initialValue: Setting, host: Host): Promise<Setting> {
  const offered = settingsFor(terminals, host)

  return accepted(
    await p.select<Setting>({
      message: msg.modeQuestion(offered, cap('alt+c')),
      options: offered.map((value) => ({ value, label: value, hint: msg.modeHint(value) })),
      initialValue,
    }),
  )
}
