import { siGithub } from 'simple-icons'
import { BrandIcon, NewTab } from '@/lib/icons'
import { avatarOf, type Credited, NAMED_BY, profileOf, type Thanked } from '@/lib/thanks'
import { Mark } from './mark'

function Avatar({ person, size }: { person: Thanked; size: 64 | 84 }) {
  return (
    <img
      src={avatarOf(person, size)}
      alt=""
      width={String(size)}
      height={String(size)}
      loading="lazy"
      decoding="async"
      data-credits-face
      class={size === 84 ? 'size-21 rounded-full bg-muted' : 'size-16 rounded-full bg-muted'}
    />
  )
}

function NamedBy({ person }: { person: Thanked }) {
  return (
    <a href={profileOf(person)} target="_blank" rel="noopener" data-credits-person>
      <Avatar person={person} size={84} />
      <span data-credits-badge>
        <span>
          <BrandIcon icon={siGithub} class="size-3.5" />
          npm name from
        </span>
        <span translate="no">
          <span safe>{person.name}</span>
          <NewTab class="size-3" />
        </span>
      </span>
    </a>
  )
}

function Contributor({ person }: { person: Thanked }) {
  return (
    <a href={profileOf(person)} target="_blank" rel="noopener" data-credits-person>
      <Avatar person={person} size={64} />
      <span translate="no" class="inline-flex items-center gap-1 text-sm font-semibold">
        <span safe>{person.name}</span>
        <NewTab class="size-3.5 text-muted-foreground" />
      </span>
    </a>
  )
}

export function Thanks({ contributors }: { contributors: readonly Credited[] }) {
  return (
    <section aria-labelledby="thanks" data-credits>
      <div data-credit>
        <h2 id="thanks" class="font-display text-display-xl font-black">
          Special thanks
        </h2>
        <p class="max-w-[34ch] text-base text-pretty text-soft-foreground">
          ttheme will always be open source, and these people help keep it going.
        </p>
      </div>

      <div data-credit>
        <NamedBy person={NAMED_BY} />
      </div>

      {contributors.length > 0 ? (
        <div data-credit>
          <h3 class="text-xs font-bold tracking-caps text-muted-foreground uppercase">Contributors</h3>
          <ul class="flex flex-wrap justify-center gap-x-8 gap-y-6">
            {contributors.map(({ login, id }) => (
              <li>
                <Contributor person={{ login, id, name: login }} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div data-credit>
        <p class="font-display text-display-md font-black">And You</p>
      </div>

      <div data-credit data-credits-end>
        <span class="text-display-xl">
          <Mark />
        </span>
        <p class="font-display text-display-sm font-extrabold">Thank you for making ttheme better.</p>
        <p class="text-sm text-muted-foreground">With love from the ttheme community</p>
      </div>
    </section>
  )
}
