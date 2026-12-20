# Commands

Every ttheme command, with its arguments, actions and options: using a palette
in a tab, pins and presets, adding palettes and marketplaces, making, checking
and sharing your own, and setting up your terminals.

A bare `ttheme` opens Preview, Browse and Config, where most of this is a key
away. `ttheme help <command>` prints one command in your terminal, and
`ttheme <command> --help` does the same without running it.

Before ttheme is set up, run `init`, `uninstall` and `info` through npx or bunx
in place of `ttheme`:

```sh tab="npx"
npx ttheme@latest info
```

```sh tab="bunx"
bunx ttheme@latest info
```

Every command exits 0 when it is done, 1 when it failed, 2 when nothing changed
because you cancelled or what it would write is already there, 3 on invalid
input, with a message naming what it takes, and 4 when a network request
failed. Closing a bare `ttheme` exits 0.
