# Configuration

Your settings and files, and every setting with its default.

Settings live in `~/.config/ttheme/config.zsh`. The Config tab in `ttheme`
edits them in place, and `ttheme config` opens the file in `$EDITOR`. Ten of
them belong to each [preset](../guide/use.md#presets-for-home-and-away).

In Config, `ctrl+z` puts the last setting you changed back, and `ctrl+y` changes it
again. `enter` saves.

## Files

ttheme follows the XDG folders ([Environment Variables](environment.md#folders)).
`~/.config/ttheme` holds only what you chose, so it can go into your dotfiles.

| File | What it holds | Changed by |
|---|---|---|
| `config.zsh` | Your settings | `ttheme config`, Config in `ttheme` |
| `installed.json` | The palettes, terminals and marketplaces you set up, and the palette new tabs start with | `init`, `ttheme add`, `ttheme` |
| `tone.json` | The colors you tuned over a marketplace's palettes | `ttheme tone`, the editor |
| `pins` | Your folder and ssh pins | `ttheme pin`, `ttheme unpin` |
| `presets/` | Your other presets, each a folder with its own `config.zsh` of the ten settings a preset keeps, `pins` and `startup.json` | `ttheme preset` |
| `marketplace/` | Your own palettes | `ttheme new`, `ttheme edit`, or you |

`~/.local/share/ttheme` holds your pictures and the command itself,
`~/.local/state/ttheme` what this machine remembers, and `~/.cache/ttheme` what
ttheme can fetch again.
