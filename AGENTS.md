# Agent Development Guide

What no check catches. Lint, typecheck, the tests and the commit hooks hold the rest, and say why when they fail.

## Commands

- Every dev command is a `mise` task (`mise tasks`). The pre-push hook runs `mise run ci` first, which leaves `mise run parity` to the merge queue: run it yourself before pushing a change to what a terminal shows, and with `--update` where the change means to move `tests/parity/facts.tsv`. Never push with `--no-verify`.
- `mise run ci` skips a task while the files its `sources` in `mise.toml` match are as they were when it last passed. A task's sources name everything it reads, relative to its `dir`: a file they leave out, or a pattern that matches nothing, lets a change through unchecked.
- Off CI `mise run parity` walks only what the reach map `mise run parity:record` writes says a change can reach, and CI walks everything. `IGNORED` in `tests/parity/affected.ts` names what no walk reads: a file a walk starts reading leaves it.
- While a change goes back and forth with the person you work for, run no check unless a round asks to see something.
- A test holds what a screen does, never its copy: no golden of a whole screen, no regex over a question's whole line, its badge or the spaces between its answers.
- `mise run sandbox`, `compat` and `trace` open windows on the user's screen: run them only when the person asks, save `compat --linux`, which runs in containers. Never run ttheme end to end against the real `~/.config` or `~/.zshrc`.

## Directory Structure

- The pure model, which the site's browser code imports too: `src/core/`
- Every line a user reads: `src/messages/`
- The zsh layer: `shell/`
- The site: `site/`
- Docs pages: `docs/`
- The built-in palettes live in ttheme-project/marketplace, and are made with `.agents/skills/builtin-palettes`, never with the ttheme-palette skill alone: that one runs an installed ttheme and writes to the user's own marketplace.

## Issue and PR Guidelines

- A report on a terminal-side change says whether real terminals were checked.
- A commit body says how things were, how they are now and why.

### With push access

- A change reaches `main` only through a pull request in the merge queue, which runs all of ci on it merged, or `ci:site` alone where `tests/lane.sh` finds nothing but the site, its tour's tools, docs and Markdown in it: push a branch, then `gh pr create --fill` and `gh pr merge --auto`. The pull request's own ci run skips every job, unless it comes from a fork or Dependabot, so the queue is the first to run a change on Linux: `gh workflow run ci.yml --ref <branch>` runs it there sooner. The queue checks on Blacksmith while the repository variable `CI_RUNNER` names its runner, and on GitHub's runners otherwise, or where the last commit's subject starts with `site:` or `docs:`: the pre-push hook (`tests/runner.zsh`) sets it while this month's free minutes last and deletes it before they run out, and `gh variable set CI_RUNNER --body ubuntu-26.04` keeps the queue on GitHub's until that is deleted. Jobs that publish stay on GitHub's, the only ones npm's trusted publishing takes. A change the queue drops needs `gh pr merge --auto` again after the fix. A change landing on `main` deploys the site and Pages.
- A change a user would notice adds a line for that user under `## Unreleased` in `CHANGELOG.md`, unless it only changes the site, which ships on its own and stays out of the release notes, and a change to a verb or a setting updates its page in `docs/` and a change to a terminal's support its row's `support` or `least` in `src/core/terminals.ts`, all in the same commit. An outside pull request gets them on its branch before it merges.
- Release only with `mise run release`; never tag, publish or edit a release by hand. A release that broke something: point npm's `latest` and the `stable` branch back at the last good version, then ship the fix with `--hotfix`.
