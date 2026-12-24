# Make a Palette

Start from a picture or tune twenty colors yourself, against the contrast
checks, then send them as a link or publish a marketplace.

## Start from a Picture

Open [ttheme.dev/builder](https://ttheme.dev/builder) and drop a picture of a
character on it, paste one or choose a file. It makes a palette of the colors
the picture holds most of, and you change what it chose:

- **Main color** colors the cursor and tints the background and the text.
- **Other colors** each go where they fit, a dark one to the selection and a red
  one to red. One with no slot left for it is marked.
- A click on the picture adds the color there, such as that of the eyes.
- **Mood** leaves the colors as they are, softens them or makes them vivid.

**Keep these colors** opens every color of the palette for tuning, and
**Export** gives the palette as a `.toml`, a share link or a marketplace. The
picture is read in your browser: it is never sent, and your drafts keep only its
colors.

## Start in the Terminal

```sh
ttheme new dusk                                    # from blank
ttheme new ayanami-rei --from ttheme-project@ttheme/evangelion/ayanami-rei   # starting from another palette's colors
ttheme edit dusk                                   # change it later
```

`ttheme new` opens the palette editor, with a mock terminal that shows your
colors as you tune them. A blank palette starts from a few seeds whose colors
already pass every contrast check.

## Tune the Colors

- `↑` `↓` pick a color, and `enter` opens its picker.
- `#` takes a color as `#rrggbb`, `rgb(…)` or `oklch(…)`.
- `✗` marks a color that fails a check, and `f` fixes it.
- `s` saves the colors and puts the palette on this tab.

Your palettes live in a marketplace of your own, named
`<you>@<marketplace>/<palette>`.

## Tune a Palette That Is Not Yours

```sh
ttheme edit hatsune-miku   # a built-in palette: your changes are kept as its tuning
```

Your changes sit on top of the marketplace's colors, and survive its updates.

## Contrast Checks

Every palette is measured against WCAG contrast: 7:1 for text, 4.5:1 for every
accent and the cursor. Where a color falls short, `ttheme check` suggests one
that passes. The checks advise; they never refuse a palette.

```sh
ttheme check hatsune-miku         # every check's numbers for a palette
ttheme check --fix hatsune-miku   # colors that pass, saved as its tuning (or into your own palette's set)
```

| Rule | Asks | Rests on |
|---|---|---|
| `foreground` | foreground on background ≥ 7:1 | WCAG AAA, enhanced contrast |
| `accents` | every accent on background ≥ 4.5:1 | WCAG AA, contrast minimum |
| `ansi0-dark` | ANSI 0 luminance ≤ 0.15, in a dark palette | ANSI 0 as black |
| `light-ansi` | ANSI 7 and 15 on background ≥ 7:1 | WCAG AAA, body text |
| `ansi8-visible` | ANSI 8 on background ≥ 3:1 | WCAG's floor for normal vision |
| `selection` | foreground on the selection ≥ 7:1 | WCAG AAA, body text |
| `ansi-role` | each accent's hue inside its role's band | the meaning of each ANSI color |
| `bright-follows` | a bright within 25° of its normal | terminals that brighten bold |
| `distinct` | no two accents in a row that read as one color | a size model of color difference |
| `ansi0-on-accents` | ANSI 0 as text on ANSI 1–6 ≥ 4.5:1 | WCAG AA, programs' colored grounds |
| `ansi7-on-ansi8` | ANSI 7 as text on ANSI 8 ≥ 3:1 | fish's selection |
| `cvd-red-green` | red and green apart for a deuteranope | a dichromat simulation |
| `cursor` | cursor on the background ≥ 4.5:1 | WCAG AA, the letter under a block cursor |

## With a Coding Agent

Ask a coding agent such as Claude Code for a character's palette, and the
`ttheme-palette` skill researches the character, measures its colors and
installs the palette.

`ttheme init` adds it for the coding agents it finds. For any other, add the
skill of the latest release, and `npx skills update` brings the next one's:

```sh
npx skills add https://github.com/ttheme-project/ttheme/releases/latest/download/ttheme-palette.tar.gz
```

## Share a Link

Send your palettes to anyone as a link. The link carries the palettes
themselves, pictures included, and `ttheme add` installs them anywhere.
Under the link, `c` copies it and a list opens a post that carries it on X,
Bluesky, Threads or the fediverse (Mastodon, Misskey and others, through
Share₂Fedi, which asks for your instance); `esc` closes it. Opening a post
also copies a screenshot of the palette in a terminal, drawn in your
terminal's font over your picture for it, so pasting adds it to the post,
and **Copy the screenshot** at the end of the list copies it alone;
where nothing can take a picture from ttheme, such as over SSH, it is saved
in your Downloads folder instead. Pasted anywhere that shows link previews,
Discord included, the link unfolds into the same kind of screenshot.

```sh
ttheme share ayanami-rei                      # one palette
ttheme share                                  # asks how to share, then which palettes
ttheme share | pbcopy                         # the palette this tab shows, straight to the clipboard
ttheme add https://ttheme.dev/builder/tt8:…   # install a link; the bare code works too
```

## Publish a Marketplace

A marketplace is a GitHub repository of palettes that anyone adds with one
command.

```sh
ttheme share   # choose "A marketplace on GitHub"
```

`share` needs [GitHub CLI](https://cli.github.com) (`gh`) logged in. It creates
the repository and pushes your palettes, and running it again pushes your
changes.

```text
ttheme-marketplace.toml
sets/
  evangelion.toml
  original.toml
works/
  starfall-academy.toml
```

```toml title="ttheme-marketplace.toml"
"$schema" = "https://www.schemastore.org/ttheme-marketplace.json"
name = "pastel"
description = "Soft palettes for long nights"

[owner]
name = "alice"   # your GitHub handle
```

Every file under `sets/` holds one or more palettes:

```toml title="sets/evangelion.toml"
"$schema" = "https://www.schemastore.org/ttheme-set.json"

[[palette]]
slug = "ayanami-rei"                               # its name in the marketplace
subject = "evangelion/ayanami-rei"                 # what it is of: a work, or a work's character
upstream.palette = "ttheme-project@ttheme/evangelion/ayanami-rei"            # the palette it was copied from, if any

[palette.colors]
background = "#201516"
foreground = "#fbdbdd"
cursor = "#ffc1c6"
selection_background = "#553444"
ansi = [ ... 16 colors ... ]
```

A work the list of works lacks goes in `works/<work>.toml`:

```toml title="works/starfall-academy.toml"
"$schema" = "https://www.schemastore.org/ttheme-work.json"
name = "Starfall Academy"
native = "スターフォール学園"   # its title in the original language
danbooru = "starfall_academy"   # its danbooru copyright tag, what the work is

[[character]]
id = "mira"
native = ["星野ミラ"]
danbooru = "mira_(starfall_academy)"   # the character's danbooru tag, which find searches
```

Check the folder before you push:

```sh
ttheme marketplace check ./ttheme-pastel
```
