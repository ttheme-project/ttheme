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
