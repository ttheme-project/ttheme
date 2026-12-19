# src/terminals

Each terminal's wiring, emitter and live paint. The rules that only one terminal follows are in `.claude/rules/terminals.md`.

- An `Emitter` (`emit/`) writes the files a release carries and a user installs by hand; a `Wiring` writes the same files into the user's own paths. A wiring whose install writes another form names the file and the reason in `src/cli/archive.test.ts`.
- Every file ttheme adds to a terminal's own folders, and every scheme name there, is `owned(<palette>)`: that is how `uninstall` finds everything `init` added.
- `init` preselects only the terminal it runs in, lists every file it will edit, and refuses to run without a TTY unless given `--yes`.
- A tab's selected text follows its foreground, its text under the cursor its background and the tab in the tab bar its cursor (OSC 19 and kitty's OSC 21 `cursor_text`, sent to every terminal since none measured draws either as text, and the `tabs` trait, `__tt_tab_color` in an adapter): whatever paints or resets that slot, here or in `shell/adapters`, sends them too. Never set a color no reset gives back, such as iTerm2's `SetColors=curfg` or Konsole's OSC 34.
- A tab's tab color lives where the terminal keeps its own: the `ttheme:` profile in iTerm2 and Konsole, left out when `TTHEME_TAB_COLOR` is off so the parent's comes back, and the watcher in kitty. An escape colors a tab only in Windows Terminal and in an iTerm2 tab already painted by OSC, since iTerm2's escape divorces the session from its profile; `TTHEME_TAB_TINTED` says a tab was colored, and only that tab is reset.
