export function screenshotTip(mac: boolean): string {
  return mac ? 'ctrl+shift+cmd+4 copies a screenshot' : 'copy a picture first'
}

export function noPictureOnClipboard(tip: string): string {
  return `No picture on the clipboard, ${tip}`
}

export function pictureOnClipboard(key: string): string {
  return `Picture on the clipboard, ${key} uses it`
}

export function noTextOnClipboard(): string {
  return 'No text on the clipboard'
}

export function sshPaste(): string {
  return 'Over SSH the clipboard is not here, paste with your terminal'
}

export function sshDrop(): string {
  return 'Over SSH the clipboard is not here, drop the file'
}

export function couldNotRead(why: string): string {
  return `Could not read the clipboard: ${why}`
}

export function nothingToUse(): string {
  return 'Nothing to use in that, drop a picture or paste one or its link'
}

export function readingPicture(): string {
  return 'Reading the picture…'
}

export function firstOf(count: number): string {
  return `The first picture of ${count}, drop one at a time to try the others`
}

export function overPixels(width: number, height: number, megapixels: number): string {
  return `${width}×${height} is over ${megapixels} megapixels`
}

export function onlyPngJpeg(): string {
  return 'only PNG and JPEG pictures work here'
}

export function notReadable(): string {
  return 'that is not a picture macOS can read'
}

export function answered(host: string, status: number): string {
  return `${host} answered ${status}`
}

export function sentWebPage(host: string): string {
  return `${host} sent a web page, not a picture, copy the image address instead`
}

export function overLimit(): string {
  return 'that picture is over 64 MB'
}

export function clipboardUnsupported(platform: string): string {
  return `reading the clipboard is not supported on ${platform}`
}

export function clipboardDenied(): string {
  return 'The clipboard read was not allowed'
}

export function terminalAnswered(status: string): string {
  return `The terminal answered ${status}`
}

export function dropFailed(why: string | undefined): string {
  return `The drop failed: ${why || 'unknown error'}`
}
