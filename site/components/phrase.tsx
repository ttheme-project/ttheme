import { escapeHtml } from '@kitajs/html'
import type { Phrase } from '@/lib/phrase'

export function PhraseText({ phrase }: { phrase: Phrase }) {
  return (
    <>
      {phrase.texts.map((text, at) => (
        <>
          {escapeHtml(text)}
          {at < phrase.names.length ? (
            <span translate="no" safe>
              {phrase.names[at]}
            </span>
          ) : null}
        </>
      ))}
    </>
  )
}
