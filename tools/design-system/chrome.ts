import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

// The browser that measures and resolves: Google Chrome on macOS, or whatever CHROME names.
export const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const FLAGS = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files']

// Loads a local page, lets its scripts run for a few virtual seconds and returns the DOM they left.
export function dumpDom(file: string, width: number, height: number, profile: string): string {
  return execFileSync(
    CHROME,
    [
      ...FLAGS,
      `--window-size=${width},${height}`,
      '--virtual-time-budget=3000',
      `--user-data-dir=${join(profile, '.chrome')}`,
      '--dump-dom',
      `file://${file}`,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 },
  )
}

export function screenshot(file: string, width: number, height: number, profile: string, png: string) {
  execFileSync(
    CHROME,
    [
      ...FLAGS,
      `--window-size=${width},${height}`,
      '--virtual-time-budget=3000',
      `--user-data-dir=${join(profile, '.chrome')}`,
      `--screenshot=${png}`,
      `file://${file}`,
    ],
    { stdio: 'ignore' },
  )
}
