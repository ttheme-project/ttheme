# src/tui

The runtime under every Node screen (Browse, init's picker, the palette editor, find) and the parts they share. Preview is the one full-window screen not on it: it stays in zsh (`shell/preview.zsh`).

- A screen is a model whose `view` returns its rows. A new file here is a screen until `.oxlintrc.json`'s lists name it a runtime file or a part.
- `Terminal` owns the terminal while a screen is up and puts back every mode a screen set on every way out. Modes a program around it already set (preview around find or Browse) are `assume`d: set, never put back.
- `Keys` is the one input decoder, so no screen reads `esc` out of half an arrow, and `lineStep` is the one table of line steps. Where a filter takes typed text, `j` and `k` are text.
- `Screen` writes only the rows that changed, and a frame costs its `view()`: keep `view` cheap. `edit` (`field.ts`) is the one line editor, and clack stays for inline questions only.
- A screen's own chrome never names a color: its accent is the terminal's slot 6. A palette's own colors (swatches, scenes, the mock terminal) stay hex, and what stays in the scrollback uses roles and slots only.
- Every full-window screen takes the mouse as well as the keys, and every mouse action has a key that does the same; init's picker takes none. A press selects, and only a release over the zone pressed acts.
- ctrl+c leaves every Node screen; Browse with something staged and the editor with something changed ask first.
- The mark `>ω` shows only in color, at most once a screen and never moving; `--version`, `info`, an error, any other notice and the spinners never carry it.
- Each piece of Browse (`browse/`) is handed what it needs, a `…Host` of fields and closures or the other pieces, never Browse.
- The palette editor never changes the terminal's own colors: only its mock terminal is drawn in the draft.
