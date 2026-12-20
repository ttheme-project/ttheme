# Get Started

Install ttheme, load its command and pick a palette. Nothing in your configs
changes until you confirm.

1. **Run init.**

   ```sh tab="npx"
   npx ttheme@latest init
   ```

   ```sh tab="bunx"
   bunx ttheme@latest init
   ```

   ttheme requires Node.js `>=22` and zsh, which macOS ships, with bunx too. It
   asks a few questions, lists every file it will change, and writes nothing
   until you say yes. ttheme then updates itself in the background and keeps
   every setting you made, and a tab opened before an update moves to the new
   version at its next prompt. Run `init` again and it asks only the questions
   it has not asked before, and `init --prompt` asks them all again from your
   choices.

   To try what comes before the weekly release, run `npx ttheme@canary init`.
   It updates from canary from then on, until `npx ttheme@latest init` brings
   it back.

   See [Terminal Support](../reference/terminals.md) for the terminals it wires.

2. **Open a new terminal to start using ttheme!**

   iTerm2, Konsole, Terminal.app and Contour read their profiles only when they
   start, so quit and reopen them once, and a `foot --server` reads its config
   once, so restart it. In Orca, pick `ttheme` as the terminal theme in
   Settings › Terminal. Tecolot reads its themes only when it starts, so quit
   and reopen it once, then pick `ttheme light` for Light Mode and
   `ttheme dark` for Dark Mode in Settings › Profiles › Appearance.

3. **Pick a palette.**

   ```sh
   ttheme
   ```

   The tab shows each palette the cursor lands on. `enter` opens its panel,
   and `enter` again asks whether it becomes the default for new tabs or stays
   in this tab. `esc` leaves the tab as it was.

For everything else, see [How to Use ttheme](use.md), [Marketplaces](marketplaces.md),
[Make a Palette](make.md) and [Commands](../cli/commands.md).
