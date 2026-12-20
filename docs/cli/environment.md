# Environment Variables

The variables ttheme reads from your environment. Every setting in
[Configuration](configuration.md) is a variable too.

## Folders

| Variable | Default | What ttheme keeps there |
|---|---|---|
| `XDG_CONFIG_HOME` | `~/.config` | `ttheme/`, your settings, pins and own palettes |
| `XDG_DATA_HOME` | `~/.local/share` | `ttheme/`, your pictures, the command itself and the files it makes for your shell and terminals |
| `XDG_STATE_HOME` | `~/.local/state` | `ttheme/`, what this machine remembers between runs |
| `XDG_CACHE_HOME` | `~/.cache` | `ttheme/`, what it fetches again when it is gone |

Set them before you run `init`.

## Network

Requests go through `HTTPS_PROXY` and `HTTP_PROXY`, except the hosts
`NO_PROXY` names, on Node.js 22.21 or newer.

## Editor and Colors

- `ttheme config` opens `VISUAL`, then `EDITOR`, then `vi`.
- `NO_COLOR` or `TERM=dumb` takes the color out of ttheme's own messages.

## Motion

`NO_MOTION=1` or `REDUCE_MOTION=1` skips the animation a first `init` ends
with.
