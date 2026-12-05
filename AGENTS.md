# AGENTS.md

What no check catches. Lint, typecheck, the tests and the commit hooks hold the rest, and say why when they fail.

## Working here

- Every dev command is a `mise` task (`mise tasks`). `mise run ci` is the gate: it runs once before a change reaches `main`, and a push to `main` deploys the site and Pages. Never push with `--no-verify`.
- While a change goes back and forth with the person you work for, run no check unless a round asks to see something.
- `mise run sandbox`, `compat` and `trace` open windows on the user's screen: drive the sandbox only through the `sandbox` skill. Never run ttheme end to end against the real `~/.config` or `~/.zshrc`.
- A report on a terminal-side change says real terminals are unchecked until the `sandbox` skill has run.
- A commit body says how things were, how they are now and why. A change a user would notice adds a line for that user under `## Unreleased` in `CHANGELOG.md`, and a change to a verb, a setting or a terminal's support updates its page in `docs/`, both in the same commit.
- Release only with `mise run release`; never tag, publish or edit a release by hand. A release that broke something: point npm's `latest` back at the last good version, then ship the fix with `--hotfix`.

## Rules

- No backwards-compat shims, deprecated aliases or legacy fallbacks. The one exception is a file a user's install holds: an update reads the shape the last stop release wrote (`src/cli/AGENTS.md`).
- Nothing is cached, in memory or on disk: a derived value is computed again where it is read, or written by the change to its input.
- A module that reads a file or a response into ttheme's types takes and returns `unknown` and goes on the decoder list in `.oxlintrc.json`.
- A map keyed by outside text (a palette's name, a booru tag or artist, a file's name) is read through `Object.hasOwn` or built with no prototype: `constructor` and `__proto__` are names such keys may carry.
- Text someone else wrote (a marketplace's files, the index, a booru's answer) is made inert (`src/core/text.ts`) before a screen or a message shows it.
- ttheme writes colors only: no font, size, codepoint map or shader in any terminal, and a palette's 16 ANSI colors, never the 256-color extension.
- A user's config is edited only through `editUserFile` (`src/store/edits.ts`).
- Every setting has one owner: `installed.json` owns the install state and `sync` derives the terminals' config blocks from it, so the zsh layer never edits them; `images.json` owns the pictures and only the CLI writes it; `config.zsh` owns the runtime settings.
- Every palette has a full name, `<publisher>/<slug>`; the bare slug is never stored.
- A format that released copies of ttheme read only gains fields; a breaking change goes under another file or prefix name (marketplace files, share codes, the marketplace index, `--json` output).
- Works and characters live in aninames' `authority/`, never here.
- Shell code works with both GNU and BSD tools; CI runs GNU's.

## Traps

- `init` copies the CLI bundle next to the shell layer and the layer runs only that copy, so installing from a checkout needs `mise run bin:build` first.
- A `mise.toml` task that hands the terminal to a TUI or a shell needs `interactive = true`.
- Iterator helpers are slower than array methods on V8 and JSC: use them for laziness or to feed `new Set`, `new Map` or `Object.fromEntries`.
- Under the test harnesses `err_return` is set: a zsh command that fails by accident leaves the function.

## Where the rest lives

| Before you change | Read |
|---|---|
| a folder under `src/`, `tests/`, `site/` or `builtin/` | the `AGENTS.md` in that folder |
| the shell layer or a terminal | `.claude/rules/terminals.md` |
| a screen, a key or the mouse | the `tui` skill, `HACKING.md` ("Working on the TUIs"), `.claude/rules/tui.md` |
| find, the picture search | `.claude/rules/find.md` |
| the wording of a screen, a message or a docs page | `.claude/rules/text.md` |
| a built-in palette | the `ttheme-palette` skill and its `references/builtin.md` |
| the terminal checks and harnesses | `HACKING.md` ("Checking the terminals") |

`CONTRIBUTING.md` has the rest: issues, palettes, what the project accepts.
