# Configuration

Where ttheme keeps your settings and files, and every setting it reads with the
values it takes and its default.

Settings live in `~/.config/ttheme/config.zsh`. Ten of them, `TTHEME_MODE`,
`TTHEME_BG`, `TTHEME_TAB_COLOR`, `TTHEME_TAB_PALETTE`, `TTHEME_BG_BLUR`,
`TTHEME_BG_STICKER`, `TTHEME_BG_COLORS`, `TTHEME_AUTO_UPDATE`,
`TTHEME_MARKETPLACE_LOOKUP` and `TTHEME_NAME_LOOKUP`, belong to each preset and
live in the `config.zsh` of the preset on
([Presets](../guide/use.md#presets-for-home-and-away)). `ttheme config` opens the preset's file in
`$EDITOR`, the Config tab in `ttheme` edits every one in place, and `alt+g` in
Preview picks how the list is grouped and sorted. `alt+c` in Preview opens
Config; on a Mac where option types characters, `alt+c` and `alt+g` work while
the filter is empty, and type `ç` and `©` once it holds text. Every open tab
reads the file again at its next prompt once it changes. Each default sits on a commented line, so a default a later
version changes reaches you; a line you uncomment keeps your value. A setting
your shell sets itself, exported or assigned in `.zshrc`, wins over the file,
save `TTHEME_MODE`, `TTHEME_BG`, `TTHEME_BG_BLUR`, `TTHEME_BG_STICKER` and
`TTHEME_BG_COLORS`, which ttheme reads from the file alone, as
[Environment Variables](environment.md) says.

## Files

ttheme keeps its files in four folders, one for each kind the XDG Base
Directory specification names, and moves each under its `XDG_*` variable when
you set it ([Environment Variables](environment.md#folders)).

`~/.config/ttheme` holds only what you chose, so it can go into your dotfiles
as it is. Edit `config.zsh` and your own palettes; ttheme's commands write the
rest.

| File | What it holds | Changed by |
|---|---|---|
| `config.zsh` | Your settings | `ttheme config`, Config in `ttheme` |
| `installed.json` | The palettes, terminals and marketplaces you set up, and the palette new tabs start with | `init`, `ttheme add`, `ttheme` |
| `tone.json` | The colors you tuned over a marketplace's palettes | `ttheme tone`, the editor |
| `pins` | Your folder and ssh pins | `ttheme pin`, `ttheme unpin` |
| `presets/` | Your other presets, each a folder with its own `config.zsh` of the ten settings a preset keeps, `pins` and `startup.json` | `ttheme preset` |
| `marketplace/` | Your own palettes | `ttheme new`, `ttheme edit`, or you |

`~/.local/share/ttheme` holds what ttheme cannot fetch again: your pictures
(`backgrounds/`), the command itself, and the files it makes for your shell and
terminals.

`~/.local/state/ttheme` holds what this machine remembers between runs,
the preset on among them.
`~/.cache/ttheme` holds what ttheme fetches again when it is gone: the
marketplaces you added, the list of works, and the pictures `find` showed you.
