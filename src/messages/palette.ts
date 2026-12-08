import { row } from './row.ts'

export function notAnAction(action: string): string {
  return `${action} is not an action, measure, consensus or make`
}

export function actionsAre(): string {
  return 'one of measure, consensus, make'
}

export function cropNotBox(text: string): string {
  return `--crop ${text} is not a box`
}

export function cropForm(): string {
  return 'four whole numbers x,y,w,h, w and h above 0'
}

export function quantOutOfRange(text: string): string {
  return `--quant ${text} is out of range`
}

export function quantRange(least: number, most: number): string {
  return `a whole number from ${least} to ${most}`
}

export function pictureUnreadable(ref: string): string {
  return `${ref} cannot be read`
}

export function pictureSource(): string {
  return 'a file or an http(s) address'
}

export function pictureNotDecoded(ref: string, why: string): string {
  return `${ref}: ${why}, PNG and JPEG work everywhere, turn anything else into a PNG`
}

export function pictureFormat(): string {
  return 'a PNG or JPEG picture'
}

export function cropOffPreview(): string {
  return '--crop does not fit the preview'
}

export function cropOffPicture(): string {
  return '--crop does not fit the picture'
}

export function namePicture(): string {
  return 'name a picture to measure'
}

export function nameTag(): string {
  return 'name a danbooru tag'
}

export function tagForm(): string {
  return 'a danbooru tag, such as gotoh_hitori'
}

export function needsUserId(setting: string): string {
  return `danbooru wants your user id, set ${setting} in \`ttheme config\``
}

export function userIdAt(profile: string): string {
  return `the number on ${profile}`
}

export function safebooruUnreadable(): string {
  return 'safebooru answered something ttheme cannot read'
}

export function passAnchors(): string {
  return 'pass --anchors <file>'
}

export function anchorsFile(): string {
  return 'a JSON file, see `ttheme help palette`'
}

export function jsonFile(): string {
  return 'a JSON file'
}

export function anchorsNotJson(path: string, why: string): string {
  return `${path} is not a JSON file ttheme can read, ${why}`
}

export function anchorsProblems(path: string, count: number): string {
  return `${path} has ${count} problem(s)`
}

export function notInAnchors(name: string | undefined, path: string | undefined): string {
  return `${name} is not in ${path}`
}

export function oneOf(names: readonly string[]): string {
  return `one of ${names.join(', ')}`
}

export function optionsUnfit(): string {
  return 'the options do not fit together'
}

export function optionsUnfitBuiltin(): string {
  return 'the options do not fit a built-in palette'
}

export function cannotMake(count: number): string {
  return `${count} palette(s) cannot be made`
}

export function localMarketplace(): string {
  return 'one of your local marketplaces'
}

export function noBaseScheme(gate: string | undefined): string {
  return `no base scheme passes the contrast checks with these anchors${gate ? `, ${gate}` : ''}`
}

export function baseUnavailable(why: string): string {
  return `base schemes unavailable (${why})`
}

export function noBaseSchemes(): string {
  return 'no base schemes to rank, the ANSI colors start from the centers of their roles'
}

export function worksHold(name: string, booru: string | undefined, tagged: string): string {
  return `${name}: the list of works holds ${booru} as ${tagged}, the palette names that`
}

export function namesAWork(key: string): string {
  return `--${key} names a work, pass --work too`
}

export function titleFromAninames(key: string): string {
  return `a built-in work's title comes from aninames, leave --${key} out`
}

export function builtinNeedsWork(): string {
  return 'a built-in palette names its work, pass --work'
}

export function worksFileUnreadable(file: string): string {
  return `${file} does not read, fix it first or its cast is lost`
}

export function newWork(id: string): string {
  return `${id} is a new work, name it with --work-name`
}

export function indexUnknownWork(work: string): string {
  return `${work}: neither aninames' authority nor its index holds that id, check the spelling`
}

export function indexUnknownCharacter(subject: string): string {
  return `${subject}: no character in aninames' index has that id, check the spelling`
}

export function indexSilent(work: string): string {
  return `${work}: aninames' index did not answer, check the spelling yourself`
}

export function pictureLine(path: string, where: string): string {
  return row('Picture', `${path}  ${where}`)
}

export function cropBox(size: string, width: number, height: number, x: number, y: number): string {
  return `${size}, a ${width}×${height} box at ${x},${y}`
}

export function previewLine(path: string, size: string): string {
  return row('Preview', `${path}  ${size}, crop boxes in its pixels`)
}

export function opaqueLine(opaque: number, pixels: number): string {
  return row('Opaque', `${opaque} of ${pixels} px`)
}

export function bucketsLine(distinct: number, levels: number): string {
  return row('Colors', `${distinct} buckets at ${levels} levels`)
}

export function exactLine(distinct: number): string {
  return row('Colors', `${distinct} exact`)
}

export function flatLine(hex: string, share: string, hct: string, shadowOf: string | undefined, lit: boolean): string {
  return `${hex}  ${share}  ${hct}  ${shadowOf ? `shadow of ${shadowOf}` : lit ? 'lit' : ''}`.trimEnd()
}

export function medianLine(hex: string, hct: string): string {
  return row('Median', `${hex}  ${hct}`)
}

export function verdictThin(posts: number): string {
  return `too few posts to tell (${posts}), your own reading decides`
}

export function verdictEyes(name: string, frequency: string): string {
  return `the eyes (${name} ${frequency})`
}

export function verdictItem(name: string, frequency: string): string {
  return `an item (${name} ${frequency})`
}

export function verdictAchromatic(): string {
  return 'an achromatic identity, keep it near-neutral'
}

export function verdictNone(): string {
  return 'no consensus, your own reading decides'
}

export function noTags(): string {
  return 'none'
}

export function tagsHeader(tag: string, posts: number, current: string | undefined): string {
  return `${tag}  ${posts} posts${current ? `  danbooru calls it ${current}` : ''}`
}

export function tagsRow(label: 'Hair' | 'Eyes' | 'Items', list: string): string {
  return row(label, list)
}

export function verdictRow(verdict: string, chromatic: boolean | undefined): string {
  const hair = chromatic === undefined ? '' : `  the hair is ${chromatic ? 'chromatic' : 'achromatic'}`

  return row('Verdict', `${verdict}${hair}`)
}

export function writeLine(changed: boolean, written: boolean, file: string): string {
  return row(changed ? (written ? 'Wrote' : 'Would write') : 'Unchanged', file || '(no marketplace yet)')
}

export function madeHeader(name: string, subject: string | undefined, base: string): string {
  return `${name}${subject ? `  ${subject}` : ''}  base ${base}`
}

export function signatureLine(
  slot: string,
  part: string,
  measured: string,
  final: string,
  delta: string,
  far: boolean,
  turned: boolean,
): string {
  return `  ${slot} ${part}  ${measured} → ${final}  ΔE ${delta}${far ? '  far from its anchor' : ''}${turned ? '  its hue turned' : ''}`
}

export function turnedLine(slot: string, from: string, to: string, rule: string): string {
  return row('Turned', `${slot} ${from} → ${to}  ${rule}`)
}

export function lookalikeLine(pair: string): string {
  return row('Reads as one', pair)
}

export function gateFailure(rule: string, detail: string): string {
  return `${rule}: ${detail}`
}

export function contrastLine(gate: string): string {
  return row('Contrast', gate)
}

export function contrastClean(): string {
  return row('Contrast', 'clean')
}

export function replacesLine(): string {
  return row('Replaces', 'the palette of that name the marketplace holds, make writes over it')
}

export function recordedHeader(work: string, characters: readonly string[]): string {
  return `${work}  ${characters.join(', ')}`
}

export function noteLine(note: string): string {
  return row('Note', note)
}

export function installedLine(names: readonly string[]): string {
  return `Installed ${names.join(', ')}, \`ttheme use <name>\` uses one in a tab`
}

export function nextLine(): string {
  return row('Next', '`mise run build`, then `mise run ci`')
}
