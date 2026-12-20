import type { PropsWithChildren } from '@kitajs/html'
import type { Facts } from '@/lib/facts'
import { initOf } from '@/lib/gallery'
import { highlightHtml } from '@/lib/highlight'
import { markCells } from '@/lib/mark-cells' with { type: 'macro' }
import { cellsWidth, type MarkCell } from '@/lib/mark-cells'
import { TERMINALS } from '../../src/core/terminals.ts'
import { TerminalScreen } from './terminal'
import { TerminalFrame } from './terminal-frame'

const LOGO = markCells(10, { 0: 4.2 })

const COLS = 80

const GAP = 4

const SWATCH_ROW = 24

const TITLE = 'ttheme@ttheme.dev'

const RULE = '-'.repeat(TITLE.length)

const PRINT_START = 320

const PRINT_GAPS = [0, 20, 70, 50, 120, 40, 30, 10, 50, 20]

const PROMPT_GAP = 220

const KEY_MS = 38

const WORD_MS = 60

const TYPE_WAIT = 140

interface Fact {
  key: string
  value: string
  name?: boolean
  tail?: string
}

function factsOf(version: string): Fact[] {
  const terminals = TERMINALS.slice(0, 3).map((terminal) => terminal.name)

  return [
    { key: 'Palettes', value: 'one for each character and tab' },
    { key: 'Pictures', value: 'behind your text, artist always credited' },
    { key: 'Terminals', value: terminals.join(', '), name: true, tail: ' and more' },
    { key: 'Version', value: version, name: true },
    { key: 'License', value: 'MIT', name: true },
  ]
}

function widthOf(fact: Fact): number {
  return `${fact.key}: ${fact.value}${fact.tail ?? ''}`.length
}

function printTimes(rows: number): number[] {
  let at = PRINT_START

  return Array.from({ length: rows }, (_, row) => (at += PRINT_GAPS[row] ?? 30))
}

function noiseOf(n: number): number {
  let h = Math.imul(n ^ (n >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)

  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32
}

function typingOf(command: string): string {
  const keys = [...command]
  let time = 0

  const hits = keys.map((_, at) => {
    time += KEY_MS * (1 + noiseOf(at + 1) / 2) + (keys[at - 1] === ' ' ? WORD_MS : 0)

    return time
  })

  const stops = hits.flatMap((hit, at) => {
    const when = `${((hit / time) * 100).toFixed(2)}%`

    return [`${(at / keys.length).toFixed(4)} ${when}`, `${((at + 1) / keys.length).toFixed(4)} ${when}`]
  })

  return `--type-wait:${TYPE_WAIT}ms;--type-time:${Math.round(time)}ms;--type-ease:linear(0, ${stops.join(', ')})`
}

function Row({ at, children }: PropsWithChildren<{ at: number | undefined }>) {
  return (
    <span data-row style={`--at:${at ?? PRINT_START}ms`}>
      {children}
    </span>
  )
}

function LogoLine({ cells }: { cells: MarkCell[] }) {
  return (
    <>
      {cells.map((cell) => (
        <i
          data-cell
          data-up={cell.up === undefined ? undefined : String(cell.up)}
          data-down={cell.down === undefined ? undefined : String(cell.down)}
          style={cell.span > 1 ? `--span:${cell.span}` : undefined}
        />
      ))}
    </>
  )
}

function FactLine({ fact }: { fact: Fact }) {
  return (
    <>
      <span data-t="8" data-b="" safe>
        {fact.key}
      </span>
      {': '}
      {fact.name ? (
        <span translate="no" safe>
          {fact.value}
        </span>
      ) : (
        <span safe>{fact.value}</span>
      )}
      {fact.tail ? <span safe>{fact.tail}</span> : null}
    </>
  )
}

export function HomeFetch({ facts }: { facts: Facts }) {
  const lines = factsOf(facts.version)
  const info = Math.max(TITLE.length, SWATCH_ROW, ...lines.map(widthOf))
  const logo = cellsWidth(LOGO)
  const command = initOf('npx')
  const safeCommand = highlightHtml('sh', command)

  const rows = [
    <span translate="no">
      <span data-t="9" data-b="">
        ttheme
      </span>
      @
      <span data-t="9" data-b="">
        ttheme.dev
      </span>
    </span>,
    <span safe>{RULE}</span>,
    ...lines.map((fact) => <FactLine fact={fact} />),
    '',
    <i data-cell data-swatch="0" />,
    <i data-cell data-swatch="8" />,
  ]

  const times = printTimes(rows.length)
  const prompt = (times.at(-1) ?? PRINT_START) + PROMPT_GAP
  const grid = `--cols-wide:${Math.max(COLS, logo + GAP + info)};--cols-narrow:${Math.max(logo, info)};--fetch-start:${PRINT_START}ms`

  return (
    <in-view class="block">
      <section aria-label="ttheme at a glance" class="pt-4 pb-20">
        <TerminalFrame raised title="ttheme" data-fetch-window class="mx-auto w-full" style={grid}>
          <div class="p-5">
            <div class="@container">
              <div data-fetch-term>
                <TerminalScreen decorative data-fetch-logo>
                  {LOGO.map((cells, row) => (
                    <>
                      {row > 0 ? '\n' : ''}
                      <Row at={times[row]}>
                        <LogoLine cells={cells} />
                      </Row>
                    </>
                  ))}
                </TerminalScreen>
                <TerminalScreen prose data-fetch-info>
                  {rows.map((row, at) => (
                    <>
                      {at > 0 ? '\n' : ''}
                      <Row at={times[at]}>{row}</Row>
                    </>
                  ))}
                </TerminalScreen>
                <div
                  data-row
                  data-fetch-prompt
                  data-highlight
                  style={`--at:${prompt}ms;--chars:${command.length};${typingOf(command)}`}
                >
                  <span aria-hidden="true" data-prompt-mark>
                    ❯
                  </span>
                  <code tabindex="0" translate="no" class="select-all">
                    {safeCommand}
                  </code>
                  <i data-prompt-cursor aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </TerminalFrame>
      </section>
    </in-view>
  )
}
