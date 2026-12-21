export type Copied = 'copied' | 'tmux' | 'sent'

export function copiedTo(named: string, how: Copied, otherwise: string): string {
  return how === 'copied'
    ? `Copied ${named}`
    : how === 'tmux'
      ? `Copied ${named} to tmux's buffer (prefix ] pastes it)`
      : `Sent ${named} to your terminal's clipboard (if it does not paste, ${otherwise})`
}

export function copyKeys(named: string): string {
  return `c copy ${named}   enter close`
}

export function selectIt(named: string): string {
  return `select ${named}`
}

export function allowClipboard(): string {
  return 'let your terminal write to the clipboard'
}

export function copyKey(what: string): string {
  return `copy ${what}`
}

export function pickKey(): string {
  return 'pick'
}

export function copyShotKey(): string {
  return 'copy'
}

export function openKey(): string {
  return 'open'
}

export function closeKey(): string {
  return 'close'
}

export function openToPost(service: string): string {
  return `No browser here, open this to post on ${service}`
}

export function copiedToPaste(named: string): string {
  return `Copied ${named}, paste it anywhere (・ω・)`
}

export function shotCopied(mac: boolean): string {
  return `Screenshot copied too, ${mac ? '⌘V' : 'Ctrl+V'} adds it to your post`
}

export function shotOnly(): string {
  return 'Copied the screenshot, paste it anywhere (・ω・)'
}

export function shotSaved(path: string, posting: boolean): string {
  return `Screenshot saved to ${path}${posting ? ', add it to your post' : ''}`
}

export function shotDrawing(): string {
  return 'Getting the screenshot ready…'
}

export function shotFailed(): string {
  return 'The screenshot could not be drawn'
}
