# Configuration

Where ttheme keeps your settings and files, and every setting it reads with the
values it takes and its default. The settings below are made from the same
source as the comments in your `config.zsh`.

Settings live in `~/.config/ttheme/config.zsh`. `ttheme config` opens it in
`$EDITOR`, `alt+c` in `ttheme` edits the common ones in place, and `alt+g`
there picks how the list is grouped and sorted. On a Mac where option types
characters, those two work while the filter is empty, and type `ç` and `©` once
it holds text. Each default sits on a commented line, so a default a later
version changes reaches you; a line you uncomment keeps your value. A setting a
later version adds is not written into the file: it keeps its default until you
add it. A variable
exported before ttheme loads wins over the file, as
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
| `config.zsh` | Your settings | `ttheme config`, `alt+c` in `ttheme` |
| `installed.json` | The palettes, terminals and marketplaces you set up, and the palette new tabs start with | `init`, `ttheme add`, `ttheme` |
| `tone.json` | The colors you tuned over a marketplace's palettes | `ttheme tone`, the editor |
| `pins` | Your folder and ssh pins | `ttheme pin`, `ttheme unpin` |
| `marketplace/` | Your own palettes | `ttheme new`, `ttheme edit`, or you |

`~/.local/share/ttheme` holds what ttheme cannot fetch again and what your shell
and terminals read when they start: your pictures and how each is shown
(`backgrounds/`), a copy of each installed palette as its marketplace gave it
(`kept.json`), the command itself, and the files ttheme makes for your shell
(`shell/`) and your terminals (`terminals/`). The command is in `versions/`, one
folder per release, and `current` points at the one new tabs run; `ttheme.zsh`,
`ttheme.js` and `launch-tab.zsh` only load it. An update adds a folder and moves
`current`; `shell/` and `terminals/` are made again from your files.

`~/.local/state/ttheme` holds what this machine remembers between runs, such as
the last release ttheme told you about, the theme Warp had before ttheme, and
your terminals' own default profiles (`host.json`). `~/.cache/ttheme` holds what
ttheme fetches again when it is gone: the marketplaces you added
(`marketplaces/`), the list of works, and the pictures `find` showed you.

An install from before this layout kept every file in `~/.config/ttheme`; the
next `init` moves each to its folder and points your shell's line at the new
one.
