import { allowClipboard, type Copied, copiedTo } from '../clip.ts'

export function unbuilt(cols: number, rows: number): string {
  return `The builder needs a window of at least ${cols}×${rows}`
}

export function based(tone: boolean, against: string | undefined): string {
  return tone ? 'as the marketplace gives it' : against ? `as ${against} has it` : 'as it opened'
}

export function tookShareCode(): string {
  return 'Took the colors of the share code'
}

export function tookPalette(name: string): string {
  return `Took the colors of ${name}`
}

export function notAColor(): string {
  return 'Not a color, use #rrggbb, rgb(r g b) or oklch(l c h)'
}

export function picturesNeed(): string {
  return 'Pictures need Ghostty, iTerm2 or kitty, outside tmux'
}

export function noOtherPalettes(): string {
  return 'No other palettes to take colors from'
}

export function copiedColor(hex: string, how: Copied): string {
  return copiedTo(hex, how, 'v pastes it here all the same')
}

export function nothingCopied(): string {
  return 'Nothing copied yet, c copies a color'
}

export function backToBuilder(): string {
  return 'g goes back to the builder'
}

export function nothingChanged(): string {
  return 'Nothing changed yet'
}

export function pasteShareCode(code: string): string {
  return `Paste a share link or a ${code} code into this window`
}

export function shareCodesUnread(): string {
  return 'Share codes are not read here'
}

export function copiedExport(what: 'code' | 'command' | 'file', how: Copied): string {
  const named = what === 'code' ? 'the share code' : what === 'command' ? 'the add command' : 'the set file'

  return how === 'copied' ? `Copied ${named}, paste it where you need it` : copiedTo(named, how, allowClipboard())
}

export function linkNeedsAnsi(): string {
  return 'l links a bright to its normal, pick an ANSI row'
}

export function linkMoved(bright: string, normal: string, together: boolean): string {
  return `${bright} and ${normal.toLowerCase()} move ${together ? 'together' : 'apart'}`
}

export function passesEveryCheck(): string {
  return 'Passes every contrast check'
}

export function nothingToUndo(): string {
  return 'Nothing to undo'
}

export function nothingToRedo(): string {
  return 'Nothing to redo'
}

export function baseMovesAlone(): string {
  return 'A base color moves alone'
}

export function scopeMoves(count: number): string {
  return count > 1 ? `${count} colors move together` : 'This color moves alone'
}

export function ratioStops(ratio: string): string {
  return `The ratio stops at ${ratio}:1 on this side of the color it is read against`
}

export function chromaStops(most: string): string {
  return `Chroma stops at ${most}, the sRGB edge for this lightness and hue`
}

export function greyNeedsChroma(): string {
  return 'A grey shows no hue, raise its chroma first'
}

export function followNeedsAnsi(): string {
  return '= works on an ANSI row, the bright takes its normal'
}

export function follows(bright: string, normal: string): string {
  return `${bright} follows ${normal.toLowerCase()}`
}

export function alreadyPasses(): string {
  return 'Already passes every contrast check'
}

export function noColorFixes(): string {
  return 'No color change fixes it'
}

export function fixMoved(count: number, passes: boolean): string {
  return `Moved ${count} ${count === 1 ? 'color' : 'colors'}${passes ? ', and every check passes' : ', closer to passing'}`
}

export function fixHintFollow(onNormal: boolean): string {
  return onNormal ? '= makes the bright follow its normal' : '= on the normal makes this follow it'
}

export function fixHintMove(): string {
  return 'f moves the colors that fail'
}

export function heldChroma(held: string, fits: string): string {
  return `Chroma ○ ${held} is held while you tune, ${fits} fits this lightness and hue`
}

export function gateTitle(failing: number, ok: string, miss: string): string {
  return failing === 0 ? ` Contrast ${ok} passes ` : ` Contrast ${miss} ${failing}  n next `
}

export function quitTitle(): string {
  return ' Apply changes? '
}

export function quitChanges(edits: number, added: number): string[] {
  return [
    ...(edits > 0 ? [`${edits} ${edits === 1 ? 'color' : 'colors'} changed`] : []),
    ...(added > 0 ? [`${added} ${added === 1 ? 'picture' : 'pictures'} added`] : []),
  ]
}

export function quitUnsaved(): string {
  return 'Unsaved changes'
}

export function answerYes(): string {
  return 'Yes'
}

export function answerNo(): string {
  return 'No'
}

export function quitApply(): string {
  return 'apply'
}

export function quitDiscard(): string {
  return 'discard'
}

export function quitKeep(): string {
  return 'keep editing'
}

export function quitAnswers(): string[] {
  return ['Apply', 'Discard', 'Keep editing']
}
