# Get Started

Three steps take you from nothing to a character's palette in your tab: run
`init`, open a new terminal, and pick a palette on the one screen ttheme gives
you. Your configs stay as they are until you confirm.

1. **Run init.**

   ```sh tab="npx"
   npx ttheme@latest init
   ```

   ```sh tab="bunx"
   bunx ttheme@latest init
   ```

   ttheme needs Node.js `>=22` and zsh; macOS ships zsh, and bunx works too.
   `init` asks which terminals to wire and which palettes to bring, lists every
   file it will change, and writes nothing until you say yes. From then on
   ttheme updates itself in the background and keeps every setting you made; a
   tab opened before an update moves to the new version at its next prompt.
   Running `init` again asks only what it has not asked before, and
   `init --prompt` asks everything again, starting from your earlier answers.

   To try what comes before the weekly release, run `npx ttheme@canary init`.
   It keeps updating from canary until `npx ttheme@latest init` brings it back.

   [Terminal Support](../reference/terminals.md) lists every terminal it wires.

2. **Open a new terminal to start using ttheme!**

   iTerm2, Konsole, Terminal.app and Contour read their profiles only when they
   start, so quit and reopen them once. A `foot --server` reads its config once,
   so restart it. In Orca, pick `ttheme` as the terminal theme under
   Settings › Terminal. Tecolot reads its themes only when it starts, so quit
   and reopen it once, then pick `ttheme light` for Light Mode and
   `ttheme dark` for Dark Mode under Settings › Profiles › Appearance.

3. **Pick a palette.**

   ```sh
   ttheme
   ```

   Preview puts each palette on the tab the moment the cursor lands on it, so
   you choose by looking. `enter` opens the palette's panel, and `enter` again
   asks whether it becomes the default for new tabs or stays in this tab
   alone. `esc` leaves the tab as it was.

Next, [How to Use ttheme](use.md) covers pins, presets and pictures,
[Marketplaces](marketplaces.md) brings in palettes from anyone,
[Make a Palette](make.md) covers the contrast checks, share links and your own
marketplace, and [Commands](../cli/commands.md) lists every command.
