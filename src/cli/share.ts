import { randomInt } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Cancelled } from '../core/cancelled.ts'
import { messageOf } from '../core/caught.ts'
import { workToml } from '../core/commons.ts'
import { type Draft, paletteToml, readOwnText, shareLink } from '../core/draft.ts'
import type { Manifest, PaletteEntry } from '../core/manifest.ts'
import { shareCode } from '../core/own.ts'
import { readmeOf, repoFor } from '../core/scaffold.ts'
import { cells } from '../core/text.ts'
import { fullName, MARKETPLACE_FILE, publisherOf, slugOf, slugProblem, tailFor, tailOf } from '../core/theme.ts'
import { upstreamFrom } from '../core/upstream.ts'
import * as msg from '../messages/share.ts'
import { available, find, readBundled, readMarketplaces, shown, untuned } from '../store/available.ts'
import { writeAtomic } from '../store/edits.ts'
import { readInstalled } from '../store/installed.ts'
import { dropOwnIn, type LocalMarketplace, localMarketplaces, ownIn, writeOwnIn } from '../store/local.ts'
import { type Homes, homesOf } from '../store/paths.ts'
import { REPO_NAME, readMarketplaceInfo, shownSource } from '../store/sources.ts'
import { readTone, tonedModes } from '../store/tone.ts'
import { colorless } from '../terminals/osc.ts'
import { linked } from '../tui/ansi.ts'
import { offerCopy } from '../tui/clip.ts'
import { pending, say } from '../tui/pending.ts'
import { qrModules, qrPicture, qrText } from '../tui/qr.ts'
import { close, MARKS, open } from '../tui/style.ts'
import { interactive } from '../tui/terminal.ts'
import * as p from './ask.ts'
import { draftFor } from './craft.ts'
import { pickPalettes } from './installs.ts'
import { newLocal } from './marketplaces.ts'
import {
  commitAll,
  createRepo,
  described,
  describeRepo,
  isPublic,
  proposalsFor,
  pushRepo,
  type Repo,
  remoteOf,
  repoExists,
  repoText,
  repoUrl,
  toolsProblem,
  unpushed,
  unsaved,
  withDescription,
} from './publish.ts'

export type Tone = 'tuned' | 'original'

interface Toned {
  entry: PaletteEntry
  original: PaletteEntry
  tuned: boolean
}

function asked<T>(answer: T | typeof p.CANCEL_SYMBOL): T {
  if (p.isCancel(answer)) {
    p.cancel(msg.nothingChanged())
    throw new Cancelled()
  }

  return answer
}

function tunedName(name: string): string {
  return `${slugOf(name)}-tuned`
}

function freeName(name: string, used: ReadonlySet<string>): string {
  let free = name

  for (let n = 2; used.has(free); n++) {
    free = `${name}-${n}`
  }

  return free
}

async function askTone(names: string[], renamed: boolean): Promise<Tone> {
  const [one] = names
  const single = names.length === 1 ? one : undefined

  return asked(
    await p.select({
      message: msg.tonePrompt(single, names),
      options: [
        {
          value: 'tuned' as const,
          label: msg.tuningLabel(),
          ...(renamed ? { hint: msg.tuningHint(single ? tunedName(single) : undefined) } : {}),
        },
        { value: 'original' as const, label: msg.originalLabel(single !== undefined) },
      ],
    }),
  )
}

async function toned(
  homes: Homes,
  manifest: Manifest,
  names: readonly string[],
  tone: Tone | undefined,
  renamed: boolean,
): Promise<Toned[]> {
  const view = untuned(homes, manifest)
  const tones = readTone(homes.configHome)
  const installed = readInstalled(homes).palettes

  const pairs = names.map((name) => {
    const original = find(view.palettes, name, installed)

    return { original, tuned: tonedModes(original, tones) }
  })

  const tunable = pairs.flatMap((pair) => (pair.tuned === pair.original ? [] : [pair.original.name]))

  const which =
    tunable.length === 0 ? 'original' : (tone ?? (interactive() ? await askTone(tunable, renamed) : 'tuned'))

  return pairs.map(({ original, tuned }) =>
    which === 'tuned' && tuned !== original
      ? { entry: tuned, original, tuned: true }
      : { entry: original, original, tuned: false },
  )
}

const CELL = /^([1-9]\d{0,3})x([1-9]\d{0,3})$/

function cellOf(env: NodeJS.ProcessEnv): { w: number; h: number } | undefined {
  const size = CELL.exec(env.TTHEME_CELL ?? '')

  return size && !colorless(env) && !env.TMUX ? { w: Number(size[1]), h: Number(size[2]) } : undefined
}

function rowsOf(text: string, cols: number): number {
  return text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(cells(line) / cols)), 0)
}

async function showLink(link: string, note: (scanned: boolean) => string, shorter: boolean): Promise<void> {
  if (!process.stdout.isTTY) {
    console.log(link)

    return
  }

  const keys = interactive()
  const modules = qrModules(link)
  const cols = process.stdout.columns || 80
  const rows = process.stdout.rows || 24
  const below = 1 + rowsOf(note(true), cols) + rowsOf(link, cols) + (keys ? 1 : 0)
  const room = { cols, rows: rows - below }
  const cell = cellOf(process.env)
  const qr = modules && (cell ? qrPicture(modules, cell, room, randomInt(2 ** 24, 2 ** 30)) : qrText(modules))
  const fits = qr !== undefined && qr.cols <= room.cols && qr.rows <= room.rows

  if (qr && fits) {
    process.stdout.write(qr.out)
  } else if (!qr) {
    console.error(msg.qrTooLong(shorter))
  } else {
    console.error(msg.qrTooBig(`${qr.cols}×${qr.rows}`, `${cols}×${rows}`, shorter))
  }

  console.error(`\n${note(fits)}`)
  console.log(linked(link, link))

  if (keys) {
    const [dim, undim] = colorless() ? ['', ''] : [open('dim'), close('dim')]
    const [ok, unok] = colorless() ? ['', ''] : [open('ok'), close('ok')]

    await offerCopy({
      text: link,
      keys: `${dim}${msg.copyKeys()}${undim}`,
      done: (how) =>
        how === 'copied' ? `${ok}${MARKS.ok} ${msg.copied()}${unok}` : `${dim}${msg.copiedHow(how)}${undim}`,
    })
  }
}

export async function runShare(names: readonly string[], tone?: Tone): Promise<void> {
  const homes = homesOf()
  const manifest = readMarketplaces(homes)
  const shared = [...new Map((await toned(homes, manifest, names, tone, true)).map((s) => [s.entry.name, s])).values()]
  const used = new Set<string>()

  const drafts: Draft[] = shared.map(({ entry, original, tuned }) => {
    const draft = draftFor(homes.dataHome, entry)
    const name = tuned ? freeName(tunedName(entry.name), used) : draft.name
    const problem = tuned ? slugProblem(name) : undefined

    if (problem) {
      throw new Error(msg.tooLongName(name, problem))
    }

    used.add(name)

    if (!tuned) {
      return draft
    }

    const copy = { ...draft, name, upstream: upstreamFrom(original) }

    try {
      readOwnText(name, paletteToml(copy), true)
    } catch (error) {
      throw new Error(msg.cannotShareTuned(entry.name, messageOf(error)), { cause: error })
    }

    return copy
  })

  const [first] = drafts
  const many = drafts.length > 1
  const tuned = shared.flatMap((s, i) => (s.tuned ? [{ from: s.entry.name, as: drafts[i]?.name }] : []))
  const [tunedOne] = tuned

  const tuning: msg.Tuning =
    tuned.length === 0
      ? 'none'
      : !many && tunedOne?.as !== undefined
        ? { as: tunedOne.as, from: tunedOne.from }
        : 'several'

  await showLink(
    shareLink(shareCode(drafts)),
    (scanned) => msg.linkNote(scanned, drafts.length, first?.name, tuning),
    many,
  )
}

export async function runShareAsked(tone?: Tone): Promise<void> {
  const how = asked(
    await p.select({
      message: msg.howPrompt(),
      options: [
        { value: 'link' as const, label: msg.linkLabel(), hint: msg.linkHint() },
        { value: 'marketplace' as const, label: msg.marketplaceLabel(), hint: msg.marketplaceHint() },
      ],
    }),
  )

  if (how === 'marketplace') {
    return shareMarketplace(tone)
  }

  const homes = homesOf()
  const manifest = readMarketplaces(homes)
  const worn = process.env.TTHEME_WORN

  const picked = await pickPalettes(available(homes, manifest, false), worn ? [worn] : [], 'palette', true, 'share')

  if (!picked) {
    throw new Cancelled()
  }

  return runShare(picked, tone)
}

async function pickMarketplace(homes: Homes): Promise<LocalMarketplace> {
  const locals = localMarketplaces(homes.configHome)

  if (locals.length === 0) {
    return newLocal(homes)
  }

  const remotes = await Promise.all(locals.map((m) => remoteOf(m.dir)))

  const choice = asked(
    await p.select({
      message: msg.whichMarketplace(),
      options: [
        ...locals.map((m, i) => {
          const remote = remotes[i]

          return {
            value: m.id,
            label: m.id,
            hint: remote && remote !== 'elsewhere' ? repoUrl(remote) : msg.notOnGithub(shownSource(m.dir)),
          }
        }),
        { value: '', label: msg.newMarketplace() },
      ],
    }),
  )

  return locals.find((m) => m.id === choice) ?? newLocal(homes)
}

interface Copy {
  entry: PaletteEntry
  slug: string
  draft: Draft
  kind: 'add' | 'update' | 'replace'
}

async function settle(
  marketplace: LocalMarketplace,
  slug: string,
  replaceable: boolean,
  taken: (slug: string) => boolean,
): Promise<string | 'replace' | undefined> {
  const answer = asked(
    await p.select({
      message: msg.alreadyHas(marketplace.id, slug),
      options: [
        ...(replaceable ? [{ value: 'replace', label: msg.replaceLabel(slug) }] : []),
        { value: 'rename', label: msg.renameLabel() },
        { value: 'skip', label: msg.skipLabel() },
      ],
    }),
  )

  if (answer === 'skip') {
    return undefined
  }

  if (answer === 'replace') {
    return 'replace'
  }

  return asked(
    await p.text({
      message: msg.nameCopy(slug),
      initialValue: `${slug}-2`,
      validate: (value) =>
        slugProblem(value ?? '') ?? (taken(value ?? '') ? msg.alreadyHas(marketplace.id, value ?? '') : undefined),
    }),
  )
}

async function copiesFor(
  homes: Homes,
  manifest: Manifest,
  marketplace: LocalMarketplace,
  picked: readonly PaletteEntry[],
  kept: readonly PaletteEntry[],
  dropped: readonly PaletteEntry[],
  tone: Tone | undefined,
): Promise<Copy[]> {
  const files = new Set(ownIn(marketplace.dir).keys())
  const keptBy = new Map(kept.map((e) => [tailOf(e.name), e]))
  const leaving = new Set(dropped.map((e) => tailOf(e.name)))
  const copies: Copy[] = []
  const used = new Set<string>()
  const taken = (tail: string) => used.has(tail) || keptBy.has(tail) || (files.has(tail) && !leaving.has(tail))
  const plain = new Map(shown(homes, manifest, false).palettes.map((e) => [e.name, e]))

  const shared = await toned(
    homes,
    manifest,
    picked.map((e) => e.name),
    tone,
    false,
  )

  for (const { entry } of shared) {
    const tail = (s: string) => tailFor(s, entry.subject)
    let slug: string | undefined = slugOf(entry.name)
    const at = tail(slug)
    let kind: Copy['kind'] = keptBy.get(at)?.upstream?.palette === entry.name && !used.has(at) ? 'update' : 'add'

    if (kind === 'add' && taken(at)) {
      const answer = await settle(marketplace, slug, !used.has(at), (s) => taken(tail(s)))

      if (answer === 'replace') {
        kind = 'replace'
      } else {
        slug = answer
      }
    }

    if (slug === undefined) {
      continue
    }

    used.add(tail(slug))
    keptBy.delete(tail(slug))
    const full = fullName(marketplace.id, slug, entry.subject)

    const copy: Draft = {
      ...draftFor(homes.dataHome, entry),
      name: full,
      upstream: upstreamFrom(plain.get(entry.name) ?? entry),
    }

    readOwnText(full, paletteToml(copy))
    copies.push({ entry, slug, draft: copy, kind })
  }

  return copies
}

async function askRepo(marketplace: LocalMarketplace): Promise<Repo> {
  for (;;) {
    const name = asked(
      await p.text({
        message: msg.repoPrompt(marketplace.owner),
        initialValue: repoFor(marketplace),
        validate: (value) =>
          REPO_NAME.test(value ?? '') && value !== '.' && value !== '..' ? undefined : msg.repoRule(),
      }),
    )

    const repo = { owner: marketplace.owner, name }
    const looking = pending(msg.lookingFor(repoText(repo)))
    const exists = await repoExists(repo)
    looking.done()

    if (!exists) {
      return repo
    }

    p.log.warn(msg.repoTaken(repoUrl(repo)))
  }
}

async function askDescription(current: string | undefined): Promise<string | undefined> {
  const typed = asked(
    await p.text({
      message: msg.descriptionPrompt(),
      ...(current ? { initialValue: current } : {}),
      placeholder: msg.descriptionPlaceholder(),
      validate: (value) =>
        /\p{Cc}/u.test(value ?? '') || (value ?? '').length > 200 ? msg.descriptionRule() : undefined,
    }),
  )

  const text = (typed ?? '').trim()

  return text === '' ? undefined : text
}

async function shareMarketplace(tone?: Tone): Promise<void> {
  const problem = await toolsProblem()

  if (problem) {
    throw new Error(problem)
  }

  const homes = homesOf()
  const marketplace = await pickMarketplace(homes)
  const remote = await remoteOf(marketplace.dir)

  if (remote === 'elsewhere') {
    throw new Error(msg.notGithub(shownSource(marketplace.dir)))
  }

  const manifest = readMarketplaces(homes)
  const view = available(homes, manifest, false)
  const all = view.palettes
  const own = all.filter((e) => publisherOf(e.name) === marketplace.id)

  const names = await pickPalettes(
    view,
    own.map((e) => e.name),
    'palette',
    true,
    'continue',
  )

  if (!names) {
    throw new Cancelled()
  }

  const chosen = new Set(names)
  const kept = own.filter((e) => chosen.has(e.name))
  const dropped = own.filter((e) => !chosen.has(e.name))

  const copies = await copiesFor(
    homes,
    manifest,
    marketplace,
    all.filter((e) => chosen.has(e.name) && publisherOf(e.name) !== marketplace.id),
    kept,
    dropped,
    tone,
  )

  const proposals = proposalsFor(view.works, readBundled(homes).commons.works, marketplace.dir, [
    ...kept.map((entry) => entry.subject),
    ...copies.map((copy) => copy.draft.subject),
  ])

  const repo = remote ?? (await askRepo(marketplace))

  const open = remote
    ? await isPublic(remote)
    : asked(
        await p.select({
          message: msg.whoCanSee(),
          options: [
            { value: true, label: msg.anyoneLabel(), hint: msg.anyoneHint() },
            { value: false, label: msg.onlyYouLabel(), hint: msg.onlyYouHint() },
          ],
        }),
      )

  const tomlPath = join(marketplace.dir, MARKETPLACE_FILE)
  const before = readFileSync(tomlPath, 'utf8')
  const was = readMarketplaceInfo(before, tomlPath).description
  const description = await askDescription(was)

  const files = ownIn(marketplace.dir)

  const drops = dropped.flatMap((e) => {
    const own = files.get(tailOf(e.name))

    return own ? [{ slug: tailOf(e.name), path: own.path }] : []
  })

  const risk = await unsaved(marketplace.dir, [...new Set(drops.map((d) => d.path))])
  const slugsIn = (paths: string[]) => drops.flatMap((d) => (paths.includes(d.path) ? [d.slug] : [])).join(', ')
  const one = risk.changed.length === 1

  const lost = [
    ...(risk.fresh.length > 0 ? [msg.noGitCopy(slugsIn(risk.fresh))] : []),
    ...(risk.changed.length > 0 ? [msg.changedSince(slugsIn(risk.changed), one)] : []),
  ]

  const named = (kind: Copy['kind']) =>
    copies
      .filter((c) => c.kind === kind)
      .map((c) => (kind === 'update' ? c.slug : `${c.slug} (from ${c.draft.upstream?.palette})`))

  const added = named('add')
  const updated = named('update')
  const replaced = named('replace')
  const removed = dropped.map((e) => slugOf(e.name))
  const works = proposals.map((proposal) => proposal.work.id)

  const lines = [
    msg.repositoryRow(repoUrl(repo), open, !remote),
    msg.descriptionRow(description),
    ...(open ? [msg.searchRow()] : []),
    ...(added.length > 0 ? [msg.addRow(added)] : []),
    ...(updated.length > 0 ? [msg.updateRow(updated)] : []),
    ...(replaced.length > 0 ? [msg.replaceRow(replaced)] : []),
    ...(works.length > 0 ? [msg.proposeRow(works)] : []),
    ...(removed.length > 0 ? [msg.removeRow(removed, shownSource(marketplace.dir), lost)] : []),
  ]

  const changes = copies.length + drops.length + proposals.length > 0 || description !== was

  const behind =
    remote !== undefined &&
    !changes &&
    ((await unpushed(marketplace.dir)) || !(await described(remote, description, open)))

  if (changes || !remote || behind) {
    p.note(lines.join('\n'), msg.noteTitle(marketplace.id))

    const go = asked(
      await p.confirm({
        message: msg.pushPrompt(remote !== undefined),
        initialValue: drops.length === 0,
      }),
    )

    if (!go) {
      p.cancel(msg.nothingChanged())
      throw new Cancelled()
    }
  }

  for (const { slug } of drops) {
    dropOwnIn(marketplace.dir, slug)
  }

  for (const copy of copies) {
    writeOwnIn(marketplace.dir, copy.slug, paletteToml(copy.draft))
  }

  for (const proposal of proposals) {
    writeAtomic(proposal.path, workToml(proposal.work))
  }

  const after = withDescription(before, description)
  readMarketplaceInfo(after, tomlPath)

  if (after !== before) {
    writeAtomic(tomlPath, after)
  }

  const readme = join(marketplace.dir, 'README.md')

  if (!remote && repo.name !== repoFor(marketplace) && existsSync(readme)) {
    if (readFileSync(readme, 'utf8') === readmeOf(marketplace)) {
      writeAtomic(readme, readmeOf(marketplace, repo.name))
    }
  }

  if (changes || !remote || behind) {
    const step = pending(msg.pushing(repoText(repo)))

    try {
      const slugs = (kind: Copy['kind']) => copies.filter((c) => c.kind === kind).map((c) => c.slug)

      const message = [
        slugs('add').length > 0 ? `Add ${msg.listed(slugs('add'))}` : '',
        [...slugs('update'), ...slugs('replace')].length > 0
          ? `Update ${msg.listed([...slugs('update'), ...slugs('replace')])}`
          : '',
        removed.length > 0 ? `Remove ${msg.listed(removed)}` : '',
        works.length > 0 ? `Propose ${msg.listed(works)}` : '',
      ]
        .filter(Boolean)
        .join('; ')

      await commitAll(marketplace.dir, message || `Share ${marketplace.id}`)

      if (remote) {
        await pushRepo(marketplace.dir)
      } else {
        await createRepo(marketplace.dir, repo, open, description)
      }

      await describeRepo(repo, description, open)
    } finally {
      step.done()
    }

    say(msg.shared(marketplace.id, repoUrl(repo)))
  }

  await showLink(repoUrl(repo), (scanned) => msg.marketplaceNote(scanned, repoText(repo), open), false)
}
