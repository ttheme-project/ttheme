# src/messages

Every line a user reads on a screen or in a command's output, one file per screen. The code that draws a screen calls a function here and never writes the sentence.

- A file is a screen or a flow (install, update, uninstall, one verb's output, one TUI screen under `tui/`). A function is one line or one block: it takes values and returns a string or `string[]`. Its only logic is choosing between wordings and plurals.
- A file imports nothing from `cli/`, `tui/`, `terminals/`, `store/` or `pictures/`. A value that needs color arrives already styled.
- A terminal says what it does in `terminals.ts`: its wiring names the facts (name, what it reads, how it reloads) and never a sentence of its own, save a fact only that terminal has.
- A line is `Label  what happens` through `row`, the label in one column. A sentence has no full stop and no dash joining clauses: a comma, or a new line. A command is in backticks.
- One word for one thing across every file: palette, tab, window, default, restart.
- `src/cli/verbs.ts` is already the one place for each verb's help; it stays there.
