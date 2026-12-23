import { siDiscord, siGithub, type SimpleIcon, siNpm, siX } from 'simple-icons'
import { CREDITS_PATH } from '@/lib/art'
import type { Facts } from '@/lib/facts'
import { BROWSE_PATH, DISCORD_URL, marketplacePath, MARKETPLACES_PATH, NPM_URL, REPO_URL, X_URL } from '@/lib/gallery'
import { BrandIcon, NewTab } from '@/lib/icons'
import { BUILTIN } from '@/lib/themes'
import { wordmarkTail } from '@/lib/wordmark'
import { Mark, MouthSpot } from './mark'
import { Wordmark } from './wordmark'

const EDGES = ['left', 'left-echo', 'right', 'right-echo', 'solid', 'echo'] as const

const GLYPHS = wordmarkTail(0.85, 0.8, 0.27)

interface FooterLink {
  label: string
  href: string
  brand?: SimpleIcon
}

export const PROJECT_LINKS: FooterLink[] = [
  { label: 'GitHub', href: REPO_URL, brand: siGithub },
  { label: 'npm', href: NPM_URL, brand: siNpm },
  { label: 'X (Twitter)', href: X_URL, brand: siX },
  { label: 'Discord', href: DISCORD_URL, brand: siDiscord },
  { label: 'Report a Bug', href: `${REPO_URL}/issues/new/choose`, brand: siGithub },
]

const COLUMNS: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Browse',
    links: [
      { label: 'Works', href: BROWSE_PATH },
      { label: 'Marketplaces', href: MARKETPLACES_PATH },
      { label: 'Built-in', href: marketplacePath(BUILTIN) },
    ],
  },
  {
    title: 'Your Own',
    links: [
      { label: 'Make a Palette', href: '/builder' },
      { label: 'Publish a Marketplace', href: '/docs/guide/make#publish-a-marketplace' },
      { label: 'Marketplaces on GitHub', href: 'https://github.com/topics/ttheme-marketplace', brand: siGithub },
    ],
  },
  {
    title: 'Project',
    links: [{ label: 'Docs', href: '/docs' }, ...PROJECT_LINKS, { label: 'Credits', href: CREDITS_PATH }],
  },
]

function outside(href: string): boolean {
  return href.startsWith('https://')
}

function OutLabel({ label }: { label: string }) {
  const at = label.lastIndexOf(' ') + 1

  return (
    <>
      <span safe>{label.slice(0, at)}</span>
      <span class="whitespace-nowrap">
        <span safe>{label.slice(at)}</span>
        <NewTab class="inline-block size-3.5 align-middle" />
      </span>
    </>
  )
}

const SLOTS = Array.from({ length: 16 }, (_, index) => index)

function Columns({ current }: { current: string }) {
  return (
    <nav
      aria-label="more"
      class="grid grid-cols-[repeat(3,auto)] justify-start gap-14 lead-band:gap-8 max-[640px]:grid-cols-3 max-[640px]:gap-3"
    >
      {COLUMNS.map((column) => (
        <div class="grid content-start gap-3">
          <h2 class="flex items-center gap-2 text-2xs font-bold tracking-caps text-muted-foreground uppercase">
            <span safe>{column.title}</span>
          </h2>
          <ul data-glide class="grid gap-2">
            {column.links.map((link) => (
              <li>
                <a
                  href={link.href}
                  data-glide-link
                  target={outside(link.href) ? '_blank' : undefined}
                  rel={outside(link.href) ? 'noopener' : undefined}
                  aria-current={link.href === current ? 'page' : undefined}
                  class="rounded-sm text-sm text-soft-foreground underline decoration-transparent decoration-2 underline-offset-4 aria-[current=page]:text-foreground aria-[current=page]:decoration-primary"
                >
                  {link.brand ? (
                    <BrandIcon icon={link.brand} class="mr-1.5 inline-block size-3.5 align-middle" />
                  ) : null}
                  <span data-glide-text>
                    {outside(link.href) ? <OutLabel label={link.label} /> : <span safe>{link.label}</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export function SiteFooter({
  facts,
  current = '',
  class: className,
}: {
  facts: Facts
  current?: string
  class?: string
}) {
  return (
    <div data-footer-reach class={className}>
      <footer-edges aria-hidden="true" data-footer-edges>
        {EDGES.map((edge) => (
          <div data-footer-edge={edge}>
            <i />
          </div>
        ))}
        <div data-footer-edge="mark" class="text-mega" style={`--glyphs:${GLYPHS}`}>
          <i />
        </div>
      </footer-edges>
      <footer data-site-footer data-footer>
        <div data-footer-top>
          <div aria-hidden="true" data-footer-field>
            <i data-footer-echo />
            <i data-footer-solid />
          </div>
          <div aria-hidden="true" translate="no" data-footer-mega class="text-mega select-none">
            <Wordmark leading={0.85} />
          </div>
          <div data-footer-body data-mouth>
            <div class="grid content-start justify-items-start gap-3">
              <a
                href="/"
                translate="no"
                data-slot="lockup"
                data-mouthed
                class="rounded-sm text-display-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mark mouth />
                <MouthSpot />
                <Wordmark />
              </a>
              <p class="text-base font-medium">Use your favorite character</p>
            </div>
            <Columns current={current} />
          </div>
        </div>
        <pill-train>
          <div aria-hidden="true" data-footer-pills>
            {SLOTS.map((slot) => (
              <i
                class="block h-2.5 min-w-1.5 rounded-full inset-ring inset-ring-foreground/16 forced-color-adjust-none motion-safe:animate-dance"
                style={`background:var(--a${slot});width:${slot % 3 === 0 ? 28 : 12}px;animation-delay:${slot * -0.6}s`}
              />
            ))}
          </div>
        </pill-train>
        <div data-footer-line class="text-xs text-muted-foreground">
          <span>MIT</span>
          <span translate="no" safe>{`v${facts.version}`}</span>
          <span>A palette is colors and post numbers, never code</span>
        </div>
      </footer>
    </div>
  )
}
