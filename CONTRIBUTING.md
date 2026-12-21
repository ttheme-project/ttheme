# Contributing

This file is for anyone opening an issue or a pull request.

A ttheme palette is someone's reading of a character or a work, in twenty
colors. The built-in palettes are the marketplace `ttheme-project@ttheme`, in a
repository of their own,
[ttheme-project/marketplace](https://github.com/ttheme-project/marketplace):
`ttheme-marketplace.toml` and `sets/<work>.toml`, one set of palettes per work. What they are of lives apart from them, in
[aninames](https://github.com/ttheme-project/aninames): `authority/works/<work>.toml`,
one file per work with its characters, which every marketplace's palettes name
and no marketplace owns. A palette merged there reaches everyone with that
marketplace's daily update, and a ttheme release carries a copy of the latest
for a first `init` that has no network.

## Issues

Every issue starts from a form:

- **Bug report** — paste what `ttheme info` prints in the terminal where it
  happened (`npx ttheme@latest info` when ttheme is not set up or
  `init` failed), and any error text, or what `TTHEME_DEBUG=1 ttheme …` prints.
- **Feature request** — the situation you are in, before any solution.
- **Docs** — the page, and the part that was hard to follow, wrong or
  missing something.
- **Terminal request** — a terminal ttheme does not wire yet, where you use
  it and how it takes colors.
- **Offer art for the banner** — a picture you drew, to stand behind the
  terminal on ttheme.dev: the link to your post and the character's palette.
- **Something else** — a note that fits none of these.

A question goes to
[Discussions](https://github.com/ttheme-project/ttheme/discussions/new?category=q-a),
where others can find the answer too.

A work or a character the lists lack, or a picture of one, is asked for in
[aninames' issues](https://github.com/ttheme-project/aninames/issues/new/choose), and
added there once it has been talked over.

Report a vulnerability privately, as [SECURITY.md](SECURITY.md) says, never in
a public issue.

## Your Own Marketplace First

You do not need this repository to share a palette. Every palette you make
lives in a marketplace of your own, and once you publish it, anyone can add it:

```sh
ttheme marketplace init dust       # <you>@dust, in ~/.config/ttheme/marketplace/dust
ttheme new rei --from ttheme-project@ttheme/evangelion/ayanami-rei   # <you>@dust/evangelion/rei: your own rei, starting from the built-in one's colors
ttheme new dusk                    # <you>@dust/dusk: an original, from the seeds in the palette editor
ttheme edit dusk                   # the same editor; the contrast checks' numbers are shown, never enforced
ttheme share                       # A marketplace on GitHub: creates the repository with gh and pushes, and again whenever it changes
```

[Make a palette](docs/guide/make.md) covers the rest: the files a marketplace
holds, what `subject` and `upstream` say, proposing a work the commons lacks,
and `ttheme marketplace check`. Give the
repository the `ttheme-marketplace` topic — `ttheme share` does for a public
one — and Browse's search and the
[marketplace page](https://ttheme.dev/browse/marketplaces) find it.

Open a pull request in
[ttheme-project/marketplace](https://github.com/ttheme-project/marketplace)
when a palette belongs in the built-in marketplace: it then has to meet
everything below.

## Works and Characters

The list of works and characters palettes are of is
[aninames' authority](https://github.com/ttheme-project/aninames/blob/main/authority/README.md),
`authority/works/<work>.toml`, one file per work. Every built-in palette's subject
is in it — `mise run build` refuses one that is not — so a palette of a new work
or character waits until the record is there and ttheme takes a version of
aninames that holds it. Ask for the record with
[an issue](https://github.com/ttheme-project/aninames/issues/new/choose); it is added
once it has been talked over. ttheme reads the list when it installs and updates,
so a marketplace's palettes find a new record without a new ttheme.

A new work needs no row in `site/lib/categories.ts`: the site places it by what
the index knows, and a row is for a place the index gets wrong.

## What This Project Accepts

**Color values, names and post numbers only.** A palette is twenty hex colors
in each mode, the work or character it is of and, optionally, the numbers of
booru posts that suit it as a background; a work is its title, its characters'
names and their booru tags. That is the whole contribution, released under the
project's MIT license.

**No character assets.** This repository does not accept, host or redistribute
character art, wallpapers, vector traces or any other asset made of a character
— transparent PNGs least of all. (The site's own fonts and the README's demo are
the project's own files, not contributions.) `.gitignore` blocks the common
image formats and a PR that adds one will be closed. Terminal background images
are built on your own machine by a local tool and written to
`~/.local/share/ttheme/backgrounds/`; they never enter this repository or the npm package.

That line is deliberate. Color values carry no copyright, so a palette named
after a character is safe to share. A character image is a different thing
entirely, and this project stays out of distributing it.

A palette may name posts by number, with how to frame them:

```toml
[[palette.picture]]
site = "yande"          # danbooru, konachan or yande
id = 825034             # the post's number on that site — never a URL
size = 60               # optional: "fill" (the default) or a percentage, 20-999
position = "center"     # optional: top-left … bottom-right, top-right by default
strength = 1.5          # optional: how strongly it shows, as a multiple of the opacity ttheme picks for each user's colors and mode (1); 0 to 100
```

`ttheme add` fetches each post from the site itself on the user's machine,
checks it against their own rating and block settings, cuts it out where the
system can, and draws it in their own coloring setting there, as `find` would.
`ttheme new`, `ttheme edit` and `ttheme share` fill this in from the pictures
you have up.

## The Set

A set holds one or more palettes, and a built-in one holds one work's:
`sets/madoka-magica.toml` in the marketplace repository holds every palette of
Madoka Magica. A palette is a `[[palette]]`
table in it — copy any of them:

```toml
"$schema" = "https://www.schemastore.org/ttheme-set.json"

[[palette]]
slug = "kaname-madoka"                     # its name: ttheme-project@ttheme/madoka-magica/kaname-madoka
subject = "madoka-magica/kaname-madoka"           # the work and character in the commons

[palette.colors]
background = "#201516"
foreground = "#fbdbdd"
cursor = "#ffc1c6"
selection_background = "#553444"
ansi = [ ... 16 colors ... ]

[palette.colors.light]                     # the same palette in its other mode
background = "#fff8f7"
...
```

The tables after a `[[palette]]` that start with `palette.` belong to it, up to
the next one. The folder holds sets only — the shelf a palette sits on is its
subject's work, whose title, cast and lead live once, in aninames' authority,
never in a set.

## Rules

One palette per pull request. At most three open at a time.

- A `[[palette]]` table in its subject's work's set, `sets/<work>.toml`, which
  the build that ships ttheme holds it to. Its `slug` is lowercase letters,
  digits and single hyphens, at most 40 characters, and no other palette of its
  work has it. A palette of a character takes
  the character's `id` for its `slug`.
- `subject` names a work or a character, as `<work>/<character>`. One
  aninames' authority lacks is not refused: its shelf is named by the work's id
  until aninames holds it.
- The character's colors go in `cursor`, `selection` and `foreground`, which
  every screen and card draws a palette by; an ANSI color holds one only where
  its hue fits that color's role.
- Take the ANSI ramp's base scheme from
  [mbadolato/iTerm2-Color-Schemes](https://github.com/mbadolato/iTerm2-Color-Schemes),
  or from a source whose license permits it — say which in the PR.
- `[palette.colors]` is the palette in the mode it was made in, and
  `[palette.colors.light]` (`[palette.colors.dark]` for a light palette) the
  same palette in the other one, which people who use the other mode see. Write
  it with `bun tools/palette/light.ts --write <set>`, which
  mirrors each palette's `[palette.colors]` in the set into the other mode; the
  build that ships ttheme refuses a built-in palette without it.
- The contrast checks (`GATE_RULES` in `src/core/contrast.ts`; the rules:
  [docs/guide/make.md](docs/guide/make.md#contrast-checks)) are advice here as
  everywhere: `ttheme check` and Browse show a built-in palette's numbers, and
  nothing refuses one that misses a check.

The `ttheme-palette` skill (`skills/ttheme-palette/SKILL.md`), with what
`.agents/skills/builtin-palettes/SKILL.md` changes in it for the built-in
marketplace, documents how the existing palettes were measured and harmonized,
if you want to build one the same way.

## Setting Up

ttheme's tasks run through [mise](https://mise.jdx.dev) 2026.11.3 or later,
which also installs the bun and node versions `mise.toml` names. The checks
need zsh, tmux and sqlite3 on your `PATH`.

```sh
git clone https://github.com/ttheme-project/ttheme
cd ttheme
mise install   # bun 1.4 and node 22
bun install
git config core.hooksPath .githooks   # a push runs the checks CI would
```

Every task is `mise run <task>`; `package.json` has no scripts, and takes none.

## Before You Open the PR

```sh
mise run format   # fixes most of what lint would fail on
mise run ci
```

That checks your commit subjects (`<area>: <summary>`, the areas listed in
[`tests/commits.zsh`](tests/commits.zsh), which names them when a subject
misses), then runs lint, typecheck, tests, the build, the shell check, the Ghostty config check (where `ghostty` is
installed, which it is not on CI), the node bundle check, the TUI screens, the
site's typecheck and XSS scan, the cost ratchet and the parity walk — exactly
what CI runs. Once `mise run parity:record` has recorded a reach map, the parity
walk walks only what your change can reach, and CI still walks all of it.

It builds first, then runs every check on past a failure, so one run names each
task that fails. A task that lists `sources` in `mise.toml` is skipped, there and
when you run it alone, while those files are as they were when it last passed on
your machine: after a fix, `mise run ci` runs only what failed and what the fix
touches. `mise run --force <task>` runs a task anyway.

Each task that passes prints one line and each that fails prints all it
wrote, once it ends. `mise tasks log <task>` prints a task's whole output from
its last run.

```sh
mise run build                # regenerates dist/ for every terminal
mise run build --only kitty   # one terminal's subtree, plus the shared files
```

A change to the shell layer, a terminal or a screen has checks of its own:
`mise tasks` lists them.

## Using AI Tools

Use whatever tools you like. You are the author of what you submit, whichever
tool wrote it: read all of it before you ask for a review, run `mise run ci`
yourself, and be ready to answer questions about it in the review.

If a tool wrote a substantial part, say so at the end of the commit message with
the tool's own `Co-Authored-By:` trailer. It only helps the review; nothing is
refused for having it or for leaving it out. The repository's own agent rules
are in `AGENTS.md`.

Claude Code reads `AGENTS.md` only while no `CLAUDE.md` (in the checkout or its `.claude` folder) or
`CLAUDE.local.md` sits in your checkout or in a folder above it (your own
`~/.claude/CLAUDE.md` does not count); if you keep one, set **Project
instructions** to `claude-md-and-agents-md` in `/config`, or it reads none of
the `AGENTS.md` files. Gemini CLI reads `AGENTS.md` once its `context.fileName`
setting names it.
