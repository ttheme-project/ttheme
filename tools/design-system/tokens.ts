export const COLOR_USAGE: Record<string, string> = {
  background:
    "bg-background. The page: the worn palette's background (--bg). Every surface but a raised one is this color.",
  foreground:
    "text-foreground. Names, headings and body text: the palette's foreground (--fg). On background, card and popover.",
  card: 'bg-card. The same color as background: a card, a field or a pressed toggle is told apart by its hairline and shadow, never by a lighter fill.',
  popover:
    "bg-popover. A popover's solid fill, the header's docked menus and search included; a panel that floats over the page's ground uses glass-panel.",
  'popover-foreground': 'text-popover-foreground. Text on popover.',
  primary:
    "The worn palette's cursor color (--cu), its one accent: the page's main button, links, focus, the current item, and the header's line, palette tab and docked panels' edge. Never decoration or a section heading. As small text it never carries a meaning alone.",
  'primary-foreground': "text-primary-foreground. Text and icons on primary: the palette's background.",
  secondary:
    "bg-secondary. The palette's selection color (--se): an outline or muted button's hover and open fill, and selected text, under foreground.",
  muted:
    'bg-muted. foreground at 6% over background (OKLab): ghost hover, a row hover; bg-muted/65 for a track or a command row.',
  'muted-foreground':
    'text-muted-foreground. foreground at 62%: ids, counts, labels, taglines, on background, card and muted. Not on accent, where it falls under 4.5:1 on many palettes. 80% under prefers-contrast: more.',
  'soft-foreground':
    'text-soft-foreground. foreground at 82%: resting controls, body copy next to a name. 92% under prefers-contrast: more.',
  'faint-foreground':
    'foreground at 42%: placeholders and the search icon only; never text a person must read. 66% under prefers-contrast: more.',
  accent:
    'bg-accent. primary at 15% over background: the current chip where a list is a strip, the docs notice. Text on it is foreground, never muted-foreground.',
  highlight:
    "--highlight. primary at 20% over background, faded in from a row's left (lit): the current row of a list, and a row of the header's menus under the pointer. Text on it is foreground or soft-foreground, never muted-foreground.",
  destructive: "text-destructive. The palette's ansi1 (--a1): something stopped working. Always with a word.",
  success: "text-success. The palette's ansi2 (--a2): a contrast check that passes, always beside its number.",
  warning:
    "text-warning. The palette's ansi3 (--a3): a contrast check a marketplace palette fails, beside its number. Advisory, never refusal.",
  star: "GitHub's star, beside a star count: a fixed gold, one per mode.",
  raised: "--raised. foreground at 9% in dark mode, the page's own background in light: the landing's credit tab only.",
  'raised-edge':
    "--raised-edge. foreground at 22%: the hairline of the landing's credit tab. 40% under prefers-contrast: more.",
  border:
    'border-border. foreground at 14%: every hairline. Never text, never a meaning on its own. 36% under prefers-contrast: more.',
  input: 'border-input. foreground at 26%: a hairline on hover. 50% under prefers-contrast: more.',
  ring: 'ring-ring. The cursor color: focus, a solid 2px ring with a 2px offset in background; a field adds ring-4 ring-ring/35.',
  overlay: "bg-overlay. A dialog's backdrop: the shadow ink at 44% in dark mode, 34% in light.",
  glass:
    'bg-glass. background at 72%, under blur 14px: a glass Badge or Button on a picture. Solid under prefers-reduced-transparency.',
  'glass-panel':
    "bg-glass-panel. foreground 5% over background, at 70%, under blur 22px, for what floats over the page: the docs' page menu on a phone and the not-found page's menu.",
  sidebar:
    "bg-sidebar. foreground at 3%: the docs' shell and file blocks, tabs and open folds. A page's columns lie on background, with a hairline between them.",
}

export const SHADOW_USAGE: Record<string, string> = {
  'shadow-sm': 'shadow-sm: a resting card, a pressed toggle. The first two layers.',
  'shadow-md': 'shadow-md: a hovered card. The first three layers.',
  'shadow-lg':
    "shadow-lg: popovers, dialogs and raised terminal windows; the header's docked panels cast none. All four layers.",
  'shadow-glow':
    "shadow-glow: the page's one main button (Button lead on the landing, Button main in the phone menu). The first three layers in the worn primary at 24%; the one shadow that is not ink.",
  'drop-shadow-md': "drop-shadow-md: a terminal's app icon. The first two layers.",
}

const DISPLAY: [string, string, number, string, string, string][] = [
  [
    'display-hero',
    '68px',
    1.08,
    '-0.02em',
    'use souryuu-asuka-langley',
    'text-display-hero. The landing headline; fluid clamp(44px, 4.72vw, 68px).',
  ],
  [
    'display-xl',
    '72px',
    1.02,
    '-0.02em',
    'Neon Genesis Evangelion',
    "text-display-xl. Credits' title, what is missing, the landing's thanks and a work's name on a phone; fluid clamp(40px, 6vw, 72px).",
  ],
  [
    'display-lg',
    '44px',
    1.1,
    '-0.01em',
    'Browse',
    "text-display-lg. A docs page's title, a work's name over its list, the landing's section titles, the phone menu's links; fluid clamp(28px, 3.2vw, 44px).",
  ],
  [
    'display-md',
    '30px',
    1.15,
    '-0.01em',
    'ttheme',
    "text-display-md. Browse's two lists, its categories and a marketplace's id, the title under the landing's tour on a narrow window, the footer's lockup; fluid clamp(24px, 2.4vw, 30px).",
  ],
  [
    'display-sm',
    '24px',
    1.15,
    '-0.01em',
    'hatsune-miku',
    "text-display-sm. Section titles on a work page, the titles beside the landing's tour, a palette's name over its window, a docs h2, the header's lockup; fluid clamp(20px, 1.9vw, 24px).",
  ],
  [
    'mega',
    '300px',
    0.85,
    '-0.04em',
    'ttheme',
    "text-mega. The footer's wordmark only, cropped through its glyphs; fluid clamp(88px, 20.83vw, 300px).",
  ],
]

const TEXT: [string, string, number, number, string | null, string, string][] = [
  [
    'text-base',
    '15px',
    1.55,
    400,
    null,
    'Every palette is checked for readable text before it ships.',
    'text-base. Running text and search fields.',
  ],
  ['text-sm', '13px', 1.55, 500, null, 'Browse Palettes', 'text-sm. Controls, buttons (600), rows, popover text.'],
  [
    'text-xs',
    '12px',
    1.55,
    500,
    null,
    'Updated 2 days ago',
    "text-xs. Taglines, counts, a terminal window's views, the tip.",
  ],
  [
    'text-2xs-caps',
    '11px',
    1.3,
    700,
    '0.08em',
    'SECTION',
    'text-2xs font-bold uppercase tracking-caps. Section labels.',
  ],
  [
    'text-2xs-badge',
    '11px',
    1.3,
    600,
    '0.025em',
    'BUILT IN',
    'text-2xs font-semibold uppercase tracking-wide. Badges.',
  ],
]

const MONO: [string, string, number, number, string, string][] = [
  [
    'text-code',
    '12.5px',
    1.6,
    400,
    'ttheme use hatsune-miku',
    'font-mono text-code. Terminal screens and command rows.',
  ],
  [
    'mono-xs',
    '12px',
    1.55,
    400,
    'kecan0406@bemani/alice',
    "font-mono text-xs. Ids, hex values, a marketplace palette's full id.",
  ],
]

const STEPS: [string, string][] = [
  ['0.5', 'gap-0.5: toggles inside a group; inside a pill.'],
  ['1', "Small insets: a Kbd, a badge's vertical padding."],
  ['1.5', 'gap-1.5: icon to label in small controls; between dots.'],
  ['2', 'gap-2: icon to label in buttons and rows.'],
  ['2.5', "gap-2.5: rows of controls; a badge's horizontal padding."],
  ['3', "gap-3: between blocks in the docs; a bordered box's vertical padding (py-3)."],
  ['3.5', 'Card rows and popover padding.'],
  ['4', "gap-4: between cards and tiles; a bordered box's horizontal padding (px-4)."],
  ['4.5', "px-4.5: inside a card or a panel; a terminal screen's side padding."],
  ['5', 'The page gutter: the track is min(1280px, 100% - 40px).'],
  ['6', 'A heading or a step from what comes before it.'],
  ['8', 'h-8: the smallest field and a round icon button; gap-x-8: between columns.'],
  ['12', "gap-12 and py-12: between a page's sections."],
  ['13', "h-13: a row in the builder, the foot of the landing's stepper."],
  ['15', "h-15: a line in the phone menu; size-15: a tile in the header's menus."],
]

const RADII: [string, string, string][] = [
  ['radius', '10px', 'The base. Change only this.'],
  ['radius-sm', '6px', 'rounded-sm: a Kbd, a small tile.'],
  ['radius-md', '8px', 'rounded-md: swatches, a terminal tab, the tip.'],
  [
    'radius-lg',
    '10px',
    "rounded-lg: every box that holds no other: a field, a list row, a work's tile, a terminal window, a note, a block in the docs.",
  ],
  ['radius-xl', '14px', "rounded-xl: the docs notice, a terminal's icon on the landing."],
  [
    'radius-2xl',
    '18px',
    "rounded-2xl: a panel around boxes at p-2 (Popover sheet and menu), the landing's credit tab, a person in the credits.",
  ],
  [
    'radius-3xl',
    '22px',
    "rounded-3xl: a panel around boxes from p-3 up (Popover panel and card, a dialog, the docs' page menu, the color picker, a header menu's card), the landing's own panels.",
  ],
  [
    'radius-full',
    '9999px',
    'rounded-full: every button, toggle groups, badges, dots, the mode pill, and a character in a list.',
  ],
]

type ThemeEntry = { readonly id: string; readonly name: string }

type Resolved = Record<string, { colors: Record<string, string>; shadows: Record<string, string> }>

const head = () => Bun.spawnSync(['git', 'rev-parse', '--short', 'HEAD']).stdout.toString().trim()

export function tokensJson(themes: readonly ThemeEntry[], resolved: Resolved, fonts: object[]) {
  const perTheme = (pick: (one: Resolved[string]) => Record<string, string>, name: string) =>
    Object.fromEntries(
      themes.map(({ id }) => [id, (pick(resolved[id] as Resolved[string]) as Record<string, string>)[name]]),
    )

  return {
    name: 'ttheme',
    version: 7,
    meta: {
      source: 'github',
      repo: 'ttheme-project/ttheme',
      ref: `main@${head()}`,
      package: 'site',
      paths: { tokens: ['site/app/globals.css'], build: ['tools/design-system/build.ts'] },
      synced: new Date().toISOString().slice(0, 10),
      note: "Every colour token is a mix of the worn palette's slots; the values here are Chrome's resolution of site/app/globals.css for hatsune-miku and souryuu-asuka-langley in each mode, with no contrast or transparency preference.",
    },
    color: {
      themes: themes.map(({ id, name }) => ({ id, name })),
      tokens: Object.entries(COLOR_USAGE).map(([name, usage]) => ({
        name,
        value: perTheme((one) => one.colors, name),
        usage,
      })),
    },
    type: {
      fonts,
      families: {
        sans: "'Inter Variable', 'Inter Fallback', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
        display:
          "'Nunito', 'Nunito Fallback', 'Hiragino Maru Gothic ProN', 'Hiragino Maru Gothic Pro', 'BIZ UDGothic', 'BIZ UDGothic Fallback', sans-serif",
        mono: "'JetBrains Mono', 'JetBrains Mono Fallback', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
      },
      groups: [
        {
          name: 'Display',
          family: 'display',
          styles: DISPLAY.map(([name, fontSize, lineHeight, letterSpacing, sample, usage]) => ({
            name,
            fontSize,
            lineHeight,
            fontWeight: 900,
            letterSpacing,
            sample,
            usage,
          })),
        },
        {
          name: 'Text',
          family: 'sans',
          styles: TEXT.map(([name, fontSize, lineHeight, fontWeight, letterSpacing, sample, usage]) => ({
            name,
            fontSize,
            lineHeight,
            fontWeight,
            ...(letterSpacing ? { letterSpacing } : {}),
            sample,
            usage,
          })),
        },
        {
          name: 'Mono',
          family: 'mono',
          styles: MONO.map(([name, fontSize, lineHeight, fontWeight, sample, usage]) => ({
            name,
            fontSize,
            lineHeight,
            fontWeight,
            sample,
            usage,
          })),
        },
      ],
    },
    spacing: {
      note: "Tailwind's scale on a 4px base (--spacing: 0.25rem). Use steps as utilities (p-4.5, gap-2.5); an arbitrary value is off the system, save layout tracks, breakpoints and blur.",
      tokens: [
        { name: 'spacing', value: '4px', usage: 'The base; every step is a multiple of it.' },
        ...STEPS.map(([step, usage]) => ({ name: `step-${step}`, value: `${Number(step) * 4}px`, usage })),
      ],
    },
    radius: {
      note: 'One base, --radius: 10px; the rest are multiples (sm 0.6, md 0.8, lg 1, xl 1.4, 2xl 1.8, 3xl 2.2). A box has one corner, lg, and one that holds boxes adds the gap between them to it, so both corners turn around one center: 2xl at p-2, 3xl from p-3 up. What you press and who you pick are pills.',
      tokens: RADII.map(([name, value, usage]) => ({ name, value, usage })),
    },
    shadow: {
      note: 'A shadow takes its colour from the page it falls on, never black: --shadow-ink is the worn --bg with its lightness and its OKLab a and b scaled, and --shadow-strength scales every layer (3.4 in dark mode, 1 in light). One light casts every shadow, in layers of strength × 6% that fall further and softer: 0 1px 2px, 0 4px 8px, 0 16px 32px and 0 32px 64px. A higher tier adds the next layer, never a shadow of its own; the hairline draws the edge. shadow-glow alone casts the primary.',
      tokens: Object.entries(SHADOW_USAGE).map(([name, usage]) => ({
        name,
        value: perTheme((one) => one.shadows, name),
        usage,
      })),
    },
    tracking: {
      tokens: [
        { name: 'tracking-caps', value: '0.08em', usage: 'tracking-caps: uppercase section labels.' },
        { name: 'tracking-wide', value: '0.025em', usage: 'tracking-wide: badges.' },
      ],
    },
  }
}
