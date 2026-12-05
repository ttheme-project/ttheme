# src/terminals

Each terminal's wiring, emitter and live paint. The rules that only one terminal follows are in `.claude/rules/terminals.md`.

- An `Emitter` (`emit/`) writes the files a release carries and a user installs by hand; a `Wiring` writes the same files into the user's own paths. A wiring whose install writes another form names the file and the reason in `src/cli/archive.test.ts`.
- Every file ttheme adds to a terminal's own folders, and every scheme name there, is `owned(<palette>)`: that is how `uninstall` finds everything `init` added.
- `init` preselects only the terminal it runs in, lists every file it will edit, and refuses to run without a TTY unless given `--yes`.
