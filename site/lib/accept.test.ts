import { expect, test } from 'bun:test'
import { prefersMarkdown } from '@/lib/accept'

const kept = (accepts: (string | null)[]) => accepts.filter(prefersMarkdown)

test('only a request that names Markdown gets it', () => {
  const named = ['text/markdown', 'Text/Markdown; charset=utf-8', 'text/markdown;q=0.1']
  const unnamed = [null, '', '*/*', 'text/*', 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8']

  expect(kept([...named, ...unnamed])).toEqual(named)
})

test('a tie goes to Markdown, and HTML asked for more wins', () => {
  const won = ['text/markdown, text/html, */*', 'text/markdown;q=1.0, text/plain;q=0.8, text/html;q=0.7, */*;q=0.1']
  const lost = ['text/html, text/markdown;q=0.9', 'text/markdown;q=0.5, */*']

  expect(kept([...won, ...lost])).toEqual(won)
})

test('q=0 refuses Markdown, whatever HTML gets', () => {
  expect(kept(['text/markdown;q=0', 'text/markdown;q=0, text/html;q=0'])).toEqual([])
})
