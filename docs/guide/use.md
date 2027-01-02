# How to Use ttheme

Try palettes on, give each tab, project and ssh host its own, keep presets,
switch light and dark, and set a picture behind your text.

## Try Palettes On

`ttheme` opens Preview, Browse and Config. Preview puts each palette on the tab
as the cursor lands on it, so you choose by looking.

```screen title="ttheme"
 >ω   Preview  Browse  Config        ◆ izumi-konata  Lucky☆Star
 Preview (2/2)         work / A-Z
 ╭───────────────────────────────╮     ╭─ Picture ──────────────────────────────────────╮
 │ ⌕ Search… e.g. kita-ikuyo |…  │     │   Pictures                                 0/0 │
 ╰───────────────────────────────╯     ╰────────────────────────────────────────────────╯
                                       ╭─ Palette ──────── Passes every contrast check ─╮
   ▸ Bocchi the Rock!  ぼっち…  1      │ Background ■ .21 .014 253°                     │
   ▾ Lucky☆Star  らき☆すた      1      │ Foreground ■ .91 .021 259°                     │
▌    ■ izumi-konata   ■ ■ ■ ■ ■ ■      │ Cursor     ■ .63 .099 249°                     │
                                       │ Selection  ■ .36 .008 256°                     │
                                       ├─ ANSI ──── Normal 0–7 ───── Bright 8–15 ───────┤
                                       │ Black      ■ .26 .013 253°  ■ .57 .013 264°    │
                                       │ Red        ■ .70 .180 359°  ■ .80 .104 359°    │
                                       │ Green      ■ .80 .134 149°  ■ .88 .142 162°    │
                                       │ Yellow     ■ .78 .121 118°  ■ .88 .175 118°    │
                                       │ Blue       ■ .67 .121 250°  ■ .74 .100 250°    │
                                       │ Magenta    ■ .78 .158 312°  ■ .87 .076 299°    │
                                       │ Cyan       ■ .73 .124 230°  ■ .82 .085 233°    │
                                       │ White      ■ .87 .012 260°  ■ .95 .020 257°    │
                                       ├────────────────────────────────────────────────┤
                                       │    Edit palette                                │
                                       │    Preview palette                             │
                                       ╰────────────────────────────────────────────────╯
                                            Apply   saves and uses it in this tab
  PREVIEW   enter edit   ⇧enter apply   ⌥C Config   tab switch   ? keys
```

- `↑` `↓` move, and `tab` switches between Preview, Browse and Config.
- Typing filters by palette, work and character, in any language: `hitori` and
  `ひとり` both find `gotoh-hitori`.
- `enter` opens the palette's panel, where you edit its colors and pictures.
- `?` lists every key, and the mouse works everywhere.

## Change a Setting

Config, the third tab, edits every setting in place. `←` `→` change a setting,
and `enter` saves. Every open tab picks up a saved setting at its next prompt.

## This Tab, New Tabs and the Default

Every tab wears its own palette. `shift+enter` on a palette asks whether it
goes on this tab alone or becomes the default for new tabs.

```sh
ttheme use hatsune-miku          # this tab only
ttheme use ttheme-project@ttheme/vocaloid/hatsune-miku   # by its full name, when two marketplaces have a hatsune-miku
ttheme default hatsune-miku      # the default for new tabs
```

`ttheme off` gives every tab the terminal's own colors, and `ttheme on` brings
them back.

## Light, Dark and System

Every palette comes in a light and a dark mode.

```sh
ttheme light   # dark text on a light background
ttheme dark    # light text on a dark background
ttheme system  # the system's appearance, followed as it changes
```

A switch changes every open tab at once.

## Pin a Folder or an ssh Host

A pin gives a folder, a repository or an ssh host its own palette, so each
project looks like itself. Leave it and the tab goes back.

```pins default="ttheme-project@ttheme/vocaloid/hatsune-miku"
~/work/**     ttheme-project@ttheme/lucky-star/izumi-konata
~/work/site   ttheme-project@ttheme/bocchi-the-rock/kita-ikuyo
ssh:*.prod    ttheme-project@ttheme/bocchi-the-rock/gotoh-hitori

cd ~/work
cd api/v2
cd ~
cd ~/work/site
ssh db.prod
exit
```

```sh
ttheme pin              # this folder
ttheme pin ~/work/site  # another folder, without going there
ttheme pin ssh:teal     # one host
ttheme pin 'ssh:*.prod' # every host ending in .prod
```

Pick a palette, then how far the pin reaches:

| Reach | Covers |
|---|---|
| **This directory** | the folder alone |
| **And below** | the folder and everything under it |
| **Repository** | the whole git repository |

```sh
ttheme pins             # every pin as a tree, in its palette's colors
ttheme unpin            # this folder's pin, or choose which
ttheme unpin ssh:teal
```

To give a pin its own picture, move along the panel's **Pictures** row with `,`
and `.` before `enter`.

## Presets for Home and Away

A preset keeps a whole setup under one name: its pins, default palette and
settings. Switching changes every tab at once.

```sh
ttheme preset outside   # the first time, make it as a copy of the preset on
ttheme preset default   # back to what you had before your first preset
ttheme preset           # Config, at its Preset row
```

## Pictures

Set a picture of your character behind your text. It starts faint enough for
your text to stay readable, and its artist and post travel with it.
[Terminal Support](../reference/terminals.md) says which terminals draw
pictures.

In a palette's panel, **Search picture** (or `f`) opens find.

- find looks up art of the character for you.
- `enter` on a thumbnail tries the picture on, and `enter` again installs it.
- You can also drop or paste a picture file, a link or a screenshot.

The panel tunes a picture with `←` `→`: **Colors** tints it into the palette,
**Edge** picks **original**, **cut** or **sticker**, and **Size**,
**Position** and **Opacity** place it. **Reset** beside a row, or `=`, puts its
default back. `s` saves.

`u` or `ctrl+z` takes back the last change, and `ctrl+r` or `ctrl+y` makes it
again, even after `s`. `cmd+z`, `cmd+shift+z` and `cmd+y` do the same in a
terminal that passes them on, such as Ghostty, kitty, Alacritty, Rio or Warp. A
picture `D` removed does not come back.

**Pictures** in Config, or `TTHEME_BG=off`, takes every picture off at once.

To bring in palettes from other marketplaces, see
[Marketplaces](marketplaces.md).
