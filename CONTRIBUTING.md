# Contributing to ttheme

Thank you for helping make ttheme better!

## Before you start

- **Discuss a feature with us before you write code for it.** If there is no
  issue where a maintainer agreed to it, open a
  [Feature Request](https://github.com/ttheme-project/ttheme/issues/new?template=2-feature-request.yml)
  first, not a pull request.
- **A palette goes to [ttheme-project/marketplace](https://github.com/ttheme-project/marketplace)**,
  whose [CONTRIBUTING](https://github.com/ttheme-project/marketplace/blob/main/CONTRIBUTING.md)
  has its rules. A work or a character the lists lack, or a picture of one, is
  asked for in [aninames](https://github.com/ttheme-project/aninames/issues/new/choose).
- **Ask questions on [Discord](https://discord.gg/CAkvsW26TF)**, and report a
  vulnerability privately, as [SECURITY.md](SECURITY.md) says, never in a public
  issue.

All activity in ttheme-project is subject to our
[Code of Conduct](https://github.com/ttheme-project/.github/blob/main/CODE_OF_CONDUCT.md).

### Things we will (probably) not merge

- **Character art, or any other asset made of a character.** ttheme ships color
  values, names and post numbers only; pictures are fetched and drawn on each
  user's own machine, and `.gitignore` blocks the common image formats.
- **Giant refactorings.**
- **LLM-generated work the author doesn't understand.**

### We love PRs that...

- **Fix or extend the docs**: browse the [docs issues](https://github.com/ttheme-project/ttheme/issues?q=is%3Aissue%20state%3Aopen%20label%3Adocumentation).
- **Close issues curated for newcomers**: [good first issues](https://github.com/ttheme-project/ttheme/issues?q=is%3Aissue%20state%3Aopen%20label%3A%22good%20first%20issue%22).
- **Fix bugs**: start with the [open bugs](https://github.com/ttheme-project/ttheme/issues?q=is%3Aissue%20state%3Aopen%20label%3Abug).
- **Make ttheme work in more terminals**: see the [terminal requests](https://github.com/ttheme-project/ttheme/issues?q=is%3Aissue%20state%3Aopen%20label%3Aterminal).

## AI Policy

Use whatever tools you like. You are the author of what you submit, whichever
tool wrote it: read all of it before you ask for a review, run `mise run ci`
yourself, and be ready to answer questions about it in the review.

If a tool wrote a substantial part, say so at the end of the commit message with
the tool's own `Co-Authored-By:` trailer. It only helps the review; nothing is
refused for having it or for leaving it out. Coding agents find the repository's
own rules in [`AGENTS.md`](AGENTS.md).

## Sending changes

**Set up the checks, then run them before you open a pull request.** ttheme's
tasks run through [mise](https://mise.jdx.dev) 2026.11.3 or later, which also
installs the bun and node versions `mise.toml` names. The checks need zsh, tmux
and sqlite3 on your `PATH`.

```sh
git clone https://github.com/ttheme-project/ttheme
cd ttheme
mise install
bun install
git config core.hooksPath .githooks   # a push runs the checks CI would
mise run format                       # fixes most of what lint would fail on
mise run ci                           # exactly what CI runs
```

When preparing your pull request:

- **Keep each pull request about one thing**, leaving unrelated changes for
  another one.
- **Write each commit subject as `<area>: <summary>`**, with an area from
  [`tests/commits.zsh`](tests/commits.zsh), which names them when a subject
  misses.
- **Say how you verified it**, as the pull request template asks: for a change
  to how ttheme drives a terminal, which real terminals you checked it in. For a
  visual change, attach screenshots.

**After you open it**, a maintainer reviews it and puts it in the merge queue,
which runs every check on it merged with `main`. A maintainer adds the
`CHANGELOG.md` line, and any docs the change needs, to your branch before it
merges, so leave **Allow edits by maintainers** on.

**Opening a pull request does not guarantee a merge.** We may decline a change
that doesn't fit ttheme's direction, even after you've put work into it.
Discussing it first gives it the best chance.

## Resources

- **Tasks:** `mise tasks` lists every check and tool; `mise run build --only kitty`
  builds one terminal's subtree.
- **Terminals:** [`src/core/terminals.ts`](src/core/terminals.ts) holds what
  ttheme does in each terminal, which the
  [terminals page](https://ttheme.dev/docs/reference/terminals) is built from.
- **Palettes:** [Make a Palette](https://ttheme.dev/docs/guide/make) covers making,
  checking and publishing one in a marketplace of your own.
