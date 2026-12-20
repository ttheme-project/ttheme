---
paths:
  - "shell/**"
  - "src/terminals/**"
  - "src/core/{backdrop-tone,terminals}.ts"
  - "src/store/{wiring,edits,installed,host}*.ts"
  - "src/pictures/{backdrop,redrawing}*.ts"
  - "src/cli/{sync,images,redraw,uninstall,init/}*.ts"
  - "tests/terminal-prefs.zsh"
  - "tests/{compat,sandbox,tui}*"
  - "tests/compat/**"
  - "tests/parity/**"
  - ".agents/skills/sandbox/**"
---

# Terminals, pictures and the shell layer

## Pictures

- A changed picture always gets a new file name.
- No adapter names a picture's coloring, and a coloring change is a redraw, never staged or undone with esc.
- The CLI reads `TTHEME_BG_BLUR` from `config.zsh`, never from the environment.
- Every file a terminal or another shell reads is written to a temp file and renamed over (`writeAtomic`, `__tt_put`).
- `backgrounds/shown.conf` names the one picture up: always the palette the front tab claimed, picture or not.
- Only a tab the terminal said is in front takes the picture, and a verb typed in the tab claims with `force`.
- A verb that changes a tab's colors and picture together goes through `__tt_wear`.

## Wirings and adapters

- `src/cli/sync.ts` names no terminal: a new terminal is a row in `src/core/terminals.ts`, a module implementing `Wiring`, an emitter and an adapter. The row is the one place for its name, link, traits, detection and support page line; the shell's `__tt_detect`, the site and the support page are made from it. A trait it gains or loses at some version is a `since` pair there, read through the row's `version`: TS asks `traitsIn` or `traitsAt`, never `traitsOf`, wherever it has an env, and the shell asks `__tt_since`; no module or adapter compares a version itself. Its `engine` is the start of its XTVERSION answer, which fills a version the env leaves out; only where two rows' clues hold (an inherited variable) does the shell ask it once at start (`__tt_engine`) and take the row it names, or on silence the one engineless row whose clues hold (`__tt_mute`) unless a row answering only from `answersFrom` is older, which every `__tt_cli` call passes on as `TTHEME_ADAPTER` (`TTHEME_ASKED`, nothing it did not ask) and `detectTerminal` takes first, and a CLI run outside the shell asks the same way (`settleTerminal`). A new terminal also needs a `TERMS` entry, a `BEHAVIOR` row, an `identity`, a `Kind`, a compat column, and its facts and gaps.
- Every external command a wiring runs goes through `Host.run`.
- A config ttheme cannot edit safely is left alone, and init says so.
- Everything a terminal does differently is an adapter hook over `_osc.zsh`'s default, save an `_osc.zsh` hook that every adapter overriding it answers with a fixed yes or no: that is a trait in its row (`focus`, `holds`, `listens`, `appears`, `profiles`, `switchResets`), which the default hook reads from `start.zsh` and takes as its old default where `start.zsh` lacks it. A hook any terminal answers with logic stays a hook for all, and a switch that turns an adapter out of `_bg.zsh`'s picture work stays that mechanism's hook. A terminal that opens windows on the palette its config held at start (Contour, foot) sources `_startup.zsh`.
- `DETECTION` names Rio, Contour, Rex, Orca and Tecolot ahead of Ghostty.
- No shared shell function names a terminal for what a picture change does there: the `profiles` trait, `bakes` and `covers` make `TTHEME_PROFILES`, `TTHEME_BAKED` and `TTHEME_COVERED`, and a wiring has `pictures` exactly where its terminal profiles.
- `livePaint` is the one way a TUI repaints the tab while it browses.

## What a tab shows

- A tab that never painted stays that way when something only passes over it: give it back with the adapter's reset, never a paint, save in a terminal whose bare resets do nothing (the `resetless` trait).
- Preview's `painted` and the layers' `bg*` say only what the terminal is believed to hold, and whatever deletes the layers forgets them (`__tt_pv_bg_lost`).
- Every screen preview hands the terminal to goes through `__tt_pv_leave` and `__tt_pv_back`; the hub hands Browse its look as `TTHEME_HUB_LOOK`, and Browse's `restore` puts exactly that back.
- Every paint exports `TTHEME_PAINTED` and a reset unsets it; only a tab's own colors are kept.
- Preview's key loop never waits on a process for a picture: ask `_bg.zsh`'s runner (`__tt_bg_ask`).
- A zle widget's own processes never reach the fork ratchet's trace.
- `system` is offered only beside a terminal that passes the appearance on or follows the Mac's itself (the `appears` trait), or on Linux where the desktop portal answers (`portalAppearance`, asked once per run); a first init starts on it only where the portal names light or dark (`startsSystem`).
- One portal follower per login, kept single by a `zsystem flock` on `portal.lock`, runs only under `system` with a session bus; it writes `appearance` and wakes the shells, which remode as for any other report. One Mac appearance follower, kept single on `appearance.lock`, runs in every mode while a shell lives whose file in `shells` names a terminal that follows the Mac's appearance itself (`appears: 'os'`), started only in a session of that terminal (`__tt_os_followable`); it also writes `os-appearance`, which no sync deletes, and such a shell puts back what its terminal's switch reset: a painted tab's palette outside `system`, where no remode does it, and while off the terminal's own colors.
- A report an adapter refuses as the appearance still puts back a tab whose terminal resets its colors on its own switch (the `switchResets` trait).
- `__tt_appearance_heard` always returns 0.

## Traps

- Every function the shell calls on its own, and every block that runs while the layer is sourced, starts with `emulate -L zsh ${=${options[xtrace]:#off}:+-o xtrace}`.
- Every question to the terminal goes through `__tt_ask`.
- An answer from the terminal, a line of a file or a file's name is matched whole against a number pattern before it reaches arithmetic or an arithmetic subscript: zsh runs a `$(…)` it finds there.
- Never run `stty` inside zle or preview, and run preview's `stty -echo -icanon` in the foreground, never from `$(…)`.
- Inside double quotes spell an escape in `${var//pattern/replacement}` through a variable (`local e=$'\e'`), never `$'…'`.
- Ghostty, Alacritty and Warp leave OSC 17 unanswered: a color query ends at a DSR answer.
- Turn focus reporting on from zle's `line-init`, never from precmd.
- Ghostty applies a reload asynchronously: `ttheme off` writes everything first and reloads once.
- `TRAPURG` is defined at the top level, never over a `.zshrc`'s own, and acts only at an idle prompt.
- Inside tmux only the pane tmux last reported in front acts on a wake.
- Inside tmux the layer never tells tmux its colors, and `__tt_out` wraps every color OSC in `\ePtmux;…\e\\`.
- An ssh pin is worn from preexec, never from the remote side.
- Every reader of `TTHEME_PINS` as paths skips a key that does not start with `/`.
- Whatever writes a file the layer sources deletes its `.zwc` first and compiles a new one after it (`compileZsh`).
- Steer a Ghostty-launched shell with `ZDOTDIR` and `XDG_*`, never `HOME`.
- Preview's search row starts with ECH, never `\e[K`.
- The parity harness answers every query from the PTY data callback, never from xterm's parser.

## Ghostty

- The follower asks Ghostty through raw Apple Events addressed to the owning Ghostty's pid, never JXA's `Application(pid)`.
- A shell records nothing and starts no follower where none can run: Linux Ghostty, tmux, the latency harness.
- Preview and find lay a picture on the window's surface, padding included, balanced as Ghostty 1.4's `Size.balancePadding` does, from padding read through every `config-file` include in Ghostty's order.
- Ghostty 1.3.1 and before pins the default a reset found, which `__tt_followed` covers; the parity model keeps 1.4's reset.
- cmux is wired as Ghostty: under `TTHEME_GHOSTTY_EMBEDDED`, `__tt_reload_ghostty` signals nothing and the follower stays off.
- BSD `pkill` skips its own ancestors: `__tt_reload_ghostty` walks up to the owning Ghostty and signals only it.

## iTerm2

- `sync` owns `DynamicProfiles/ttheme.json` whole, and its temp file is made beside the folder, never inside it.
- A dynamic profile keeps a key its file drops: write `""` for a palette without a picture.
- A new tab is created wearing `ttheme: default` and never switches profile after it opens.
- `Default Bookmark Guid` moves only on `init`, `ttheme default`, and a change that makes a startup palette appear or vanish.
- While off, `ttheme: default` stays as a bare child of `itermBase`: never drop it from the file.
- Profiles and `.itermcolors` are written in Display P3, and set `Use Separate Colors for Light and Dark Mode` false outside `system`.
- A profile sets no key bindings.
- An OSC color divorces a session from its profile until the next `SetProfile`: track it in `TTHEME_ITERM_DYED`, and reset the dyed slots before a switch.
- iTerm2 ignores a switch to a profile it has not read yet: `__tt_profiled` paints OSC colors for a second after `ttheme.json` moves.
- iTerm2 shares kitty placement ids across images: every placement takes its own image's id.
- `a=d,d=i` frees the image's data too: take a picture down with `d=i,i=N,p=N`.
- iTerm2 answers no `CSI 16t`: the cell size comes from `OSC 1337;ReportCellSize`.
- iTerm2 keeps its default profile in memory and undoes an outside write while that default is dynamic.
- The Metal renderer draws no placement that leaves the grid, and before 3.7.7 flips a kitty source rectangle's `y`: there a crop is a band cut first (`crops`).
- Preview and find clear with `\e[K\e[2H\e[J` and delete images with `a=d,d=A`, never ED 2.
- iTerm2 keeps its sessions across a quit and saves dynamic profiles into its prefs, so a test run can come back on an old session or profile.

## kitty

- The adapter sends `ttheme_worn` ahead of the colors, base64'd in zsh (`__tt_b64s`), so a paint forks nothing.
- A config reload resets every OSC color: the watcher puts each window's `ttheme_worn` palette back after it.
- Every solid layer is a 3×3 of one color placed through its middle pixel (`solid`, `SOLID`).
- The block names its include from `$HOME`, never `~`.
- A kitty screenshot needs the window in front on an unlocked screen.

## Alacritty

- No `alacritty.toml` is made where Alacritty already reads one, and none is wired while it reads an `alacritty.yml`.
- `sync` writes the import before the themes whenever the file it names is already there.
- Every OSC 4 carries one color.

## WezTerm

- The block goes just before the user config's last `return config`.
- A window `background` covers an OSC 11, so the module lays the palette's background under the picture.
- A painted tab never sets `ttheme_reload`.
- The appearance handler lives in `window-config-reloaded`, never in the config's body, and writes only when the shade differs from the file.
- Kaku is wired as WezTerm: the block goes into `kaku.lua` only once Kaku wrote it, and no `wezterm.lua` is made where only `kaku.lua` exists.
- WezTerm draws no layer under the cells: find places again every image whose rows a frame rewrote, and its cover and try-on go through `ttheme_view`.
- WezTerm holds every query answer until a synchronized update ends: ask before beginning one.

## Windows Terminal

- `sync` touches `settings.json` only when the fragment changed.
- `__tt_reloaded` repaints a painted tab once the reload's reset has reached it, and leaves a tab that never painted to the reset.

## Warp

- ttheme edits only the `theme` key of `[appearance.themes]`, keeps the value it replaced in `warp.base` and writes it back while off, `"dark"` where there was none.
- A theme picked in Warp's own picker while ttheme wore a palette is the one `ttheme off` gives back.
- Every write that names a ttheme theme fills both slots of `selected_system_themes` too.
- Only the CLI's `sync` touches `enforce_minimum_contrast`: `never` where the file sets nothing while ttheme wears a palette, then exactly what it added taken back; a value the user set stays.
- init only notes Warp's Settings sync; turning it off is the user's.
- Write the settings through `__tt_put`, and put an identical link back over a linked one (`__tt_warp_relink`, `relink`).
- Every change to a theme is a new file name: never rewrite or rename over a theme file Warp has read.
- Never name a new theme file in the settings before it is ready (`warpReady`, `__tt_warp_ripe`).
- Warp finds a theme by its `name` and path together: every write reads the name from the file it names.
- A picture goes out laid opaque on the palette's background, and the opacity stays Warp's.
- Never add a warming loop that rewrites the settings on a timer.
- A new tab hears the default palette instead of asking Warp.
- A tab behind another writes nothing itself; the follower puts on the front tab's look.
- One follower per user, kept single by a `zsystem flock`, keeps one `sqlite3` open as a coprocess.
- Preview ignores SIGURG while it is open.
- Warp refuses `t=f`: a picture goes out as chunked base64 written with one `printf`.
- Warp ignores a source rectangle, draws every negative `z` above cell backgrounds, and adds a placement where another terminal moves it, so find deletes one before placing it again.
- After an OSC 112 Warp answers `#000000` for the cursor while it draws the theme's.

## Terminal.app

- Terminal.app ignores the OSC resets: a tab's startup answer is all 20 colors, the base `__tt_osc_reset` puts back.
- A ttheme profile is a copy of the user's own profile (`terminalBase`) with the palette's 20 colors as device RGB and the base's background alpha kept.
- AppleScript never writes a color.
- A picture goes out laid opaque on the palette's background at its opacity, on a canvas of the window's shape.
- A changed picture is written into the palette's existing file and renamed (`rewrite`), never given a new file.
- A running Terminal takes a new default only from one of its own tabs (`__tt_terminal_tell`), and only to a profile it has loaded.
- A one-shot `osascript` is paid by verbs, pins and a follow, never by a prompt that changes nothing; preview runs the script as a coprocess.
- A run that wires the user's real Terminal settings saves them first (`tests/terminal-prefs.zsh save`) and restores them when it ends.

## Konsole

- Konsole never draws an OSC 4, 12 or 17, and its bare OSC resets change at most what it answers, never what it draws: a palette's ANSI colors and picture reach a tab only through a color scheme.
- An OSC 10/11 color is restored in `#rrggbb`, never `rgb:`.
- Each palette's scheme is written twice: under the stable name its profile names, and under a versioned name that changes with its content, which before 26.08.3 a palette is worn with in one `OSC 50 ColorScheme=…`, never beside an OSC 11 in the same burst, with `customCursorColor` spelled lowercase.
- From 26.08.3 (`KONSOLE_VERSION` 260803 on, `TTHEME_KONSOLE_BUS`) OSC 50 takes cursor items alone: a paint is OSC 11, OSC 10 and `OSC 50 CustomCursorColor=…`, and a tab reaches a palette's scheme only through its `ttheme:` profile, switched with `Session.setProfile` over D-Bus, which answers AccessDenied and applies the colors anyway; off switches to `ttheme: own`, which inherits the user's profile, since the built-in one's name is translated. Only `__tt_shown`, a reset and a reload switch profiles, never a paint or inside tmux. Konsole reads profiles once at start and keeps a scheme while a tab shows it, so a later profile or rewritten scheme needs a restart.
- ttheme never sets `AllowEscapedLinks`: a post is a link only where the default profile allows escaped links.

## Rio

- `sync` puts `theme = "ttheme"` at the top of the config once and then rewrites only `themes/ttheme.toml`, which holds a copy of the config's own `[colors]` while there is no startup palette.
- Whenever `themes/ttheme.toml` changes, `sync` touches `config.toml`'s times, and after Rio's reload `__tt_reloaded` paints a painted tab again.

## Contour

- The wiring owns `profiles/ttheme.yml` and `colorschemes/ttheme.dark.yml` and `ttheme.light.yml`, and edits only `settings.yml`, once.
- `sync` touches `contour.yml`'s times whenever one of its files changed.
- The layer sends OSC 11 in Contour as everywhere, though Contour draws the background it started with; once it draws an OSC 11, run `mise run compat --linux --update contour`.

## Rex

- Rex has no wiring: its theme lives in the app's own settings and `init.lua` takes no colors, so a new tab opens in Rex's theme and the layer never paints the startup palette over it, which would flash.
- Rex keeps every OSC color across a change of its own theme or appearance, so nothing repaints after one.

## Orca and Tecolot

- The wiring owns `terminals/orca` whole, a data plugin whose one terminal theme `ttheme` is the startup palette in the mode worn; Orca's own settings are never written, only Orca's CLI adds or removes the folder, and the user picks the theme.
- Orca drops every OSC color of every tab whenever its terminal theme changes, about half a second after the plugin's file does: `__tt_reloaded` waits for that drop before it paints a painted tab again.
- While off the plugin keeps the palette it holds: ttheme never knew the theme the user picked before it.
- Orca keeps the OSC colors written to a hidden tab from 1.4.295, whatever the output meanwhile, resets included. Before, it dropped them when the tab showed again from a snapshot, keeping the colors from before the hide: from 1.4.291 only after more than 64 KB of output while hidden, before 1.4.291 always. Showing a tab sends the shell no focus report and no SIGWINCH, so on those versions only the next prompt's `__tt_mend` paints it again.
- Tecolot's wiring owns ttheme.light.json and ttheme.dark.json in its Themes folder, which a profile's Light Mode and Dark Mode pick, both the mode set outside `system`, and never writes its settings or profiles. Tecolot reads them once, when it starts, so the layer never paints a newer default over a tab that opened on an older one, which would flash, and every switch of the Mac's appearance puts a profile's theme back on every tab but an OSC 12 cursor, as the follower hears the same switch: `__tt_os_put_back` waits for that drop before it paints a tab again. `sync` keeps the themes the default profile picked other than ttheme's in tecolot.light.json and tecolot.dark.json among ttheme's terminals files, a built-in one found in the app's Resources through `TECOLOT_RESOURCES_DIR` or Spotlight, and while off writes them into ttheme light and ttheme dark and paints them over a tab whose reset came back to a ttheme palette (`__tt_reset_landed`, `TTHEME_TECOLOT_OWNED`), a paint `ttheme on` takes off.

## foot

- foot reads its config once, when a window opens, and never again; a `foot --server` keeps the one it started with for every window it opens. The adapter paints the startup palette over a window that opened on an older one (`__tt_heard`) and follows a new default the same way (`__tt_takes_default`, `__tt_osc_reset`).
- The wiring includes `terminals/foot.ini` from a block at the end of `foot.ini` that opens `[main]` first: foot reads `include` only there, and the last value set wins. Only a `foot.ini` that includes it sets `TTHEME_FOOT_WIRED`.
- Where foot read no `foot.ini` of the user's, the one it read from `$XDG_CONFIG_DIRS` is included first in the block that makes it, and every later write keeps that line.
- Never wire foot older than 1.26, and never leave an include whose file is gone: foot prints the error into every new window. Unwiring takes the block out before the file.
- A color in a foot config is six hex digits without `#`, and `cursor=` goes into both color sections: OSC 112 takes the custom cursor flag from `[colors-dark]`, whatever theme is on.
- A switch of foot's color theme (SIGUSR1, SIGUSR2, its key bindings) overwrites every OSC color: the adapter listens to mode 2031 in every mode and never takes the report as the appearance, since a server answers from the theme it started with.
- While off, every reset, `off`'s own and preview's or a pin's giving a tab back, paints the user's own colors (`TTHEME_FOOT_OWN_*`, read from `foot.ini` and its includes) only over a window whose reset came back to a ttheme palette (`__tt_reset_landed`); a selection they leave out goes to their text colors through OSC 17 and 19, which the next paint resets (`TTHEME_FOOT_SELECTED`), and a cursor they leave out keeps the palette's, since no OSC sets the text under it.
