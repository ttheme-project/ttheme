# src/cli

The verbs and what orchestrates them: `sync`, `init`, `refresh`, `update`, the marketplaces.

- `verbs.ts` is the one list of commands: the parser, `ttheme help`, the shell's completion and `palettes.zsh` read it. A palette is never a command (`ttheme use <palette>`), and the bare `ttheme` is the hub.
- A slug typed alone resolves to an exact full name, else the one palette with that slug, and the shell resolves the same way without a fork (`__tt_resolve`). There is no prefix matching, deliberately.
- `ttheme info` is what a bug report carries: a row added to `info` is added to the description of that field in `.github/ISSUE_TEMPLATE/bug.yml` too.
- A mode change goes through `sync`. The shell tables it writes declare every table even when empty: a zsh lookup with a `/` in its key on an undeclared name is fatal.
- `autoRefresh` never runs from the shell layer. A notice beside another verb's output goes to stderr through `advise`, and only when stderr is a terminal, since the shell layer captures stdout.
- Nothing outside a version's folder names a version: `current` links the one new shells run. Over an install `init` never edits a user's config, `config.zsh` included, except to bring ttheme's own block up to date (`staleEdits`).
- `npx` or `bunx …@latest init` is the only way a new version reaches a user, and `init` records which runner ran it for every command a message names.
- A data file a user's install holds only gains fields. A release that has to change one's shape reads the old shape too and writes the new one only when the user changes something. Three months on, before that reader goes, the last release that has it becomes a stop, which `init` installs first for a user whose files still hold the old shape; there is no stop yet, so the first one adds that step.
- `skills/ttheme-palette/` is the one source of the steps `ttheme palette` serves. A change an older copy of the skill would get wrong raises `SKILL_FORMAT` (`src/store/agent-skills.ts`) and the skill's "skill format above" number together, since `init` never refreshes a copy another tool installed.
