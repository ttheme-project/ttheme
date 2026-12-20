# Environment Variables

The variables ttheme reads from your environment: where it keeps its files, the
proxy its requests go through, the editor and colors it uses, and whether it
moves. Every setting in [Configuration](configuration.md) is a variable too,
and one your shell sets itself, exported or not, wins over `config.zsh`, except
the mode and the picture settings, which ttheme reads from the file alone.

## Folders

| Variable | Default | What ttheme keeps there |
|---|---|---|
| `XDG_CONFIG_HOME` | `~/.config` | `ttheme/`, your settings, pins and own palettes |
| `XDG_DATA_HOME` | `~/.local/share` | `ttheme/`, your pictures, the command itself and the files it makes for your shell and terminals |
| `XDG_STATE_HOME` | `~/.local/state` | `ttheme/`, what this machine remembers between runs |
| `XDG_CACHE_HOME` | `~/.cache` | `ttheme/`, what it fetches again when it is gone |

Set them before you run `init`, and the same way in every shell: the line
`init` adds to your shell's startup file looks for ttheme under
`XDG_DATA_HOME`.

## Network

On Node.js 22.21 or newer, the `ttheme` command sends its requests, such as
marketplace updates and picture searches, through `HTTPS_PROXY` and
`HTTP_PROXY`, leaving out the hosts `NO_PROXY` names. An older Node.js goes
direct.

## Editor and Colors

- `ttheme config` opens `config.zsh` in `VISUAL`, or `EDITOR` when `VISUAL` is
  not set, or `vi` when neither is.
- `NO_COLOR`, set to anything, or `TERM=dumb` leaves the color out of ttheme's
  own messages and help. Your palettes still reach your tabs.

## Motion

`NO_MOTION=1` or `REDUCE_MOTION=1` leaves out the short animation a first
`init` ends with, as do `NO_COLOR`, tmux, screen and a window smaller than 64
columns by 12 rows. `init` prints the same lines either way.
