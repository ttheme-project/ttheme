# Changelog

## Unreleased

## 1.2.143

### Undo what you tried on a picture! Plus cmd+z where your terminal passes it on, and a Reset button on each row ヽ(＾▽＾)ノ

Made a picture bigger, fainter or another color, and liked it better before? One key takes it back. In this release:

- `u` or `ctrl+z` takes back the last change to a picture, a setting or a palette's colors, and `ctrl+r` or `ctrl+y` makes it again
- `cmd+z` does too, in a terminal that passes it on, such as Ghostty
- A row of a picture you changed shows a **Reset** button that puts its default back

Plus undo that still works after you save.

> In the first five seconds of a new tab, Ghostty takes `cmd+z` for itself and can close the tab. `ctrl+z` always reaches ttheme.

#### New in this release

- **Undo and redo:** In Preview, and while you try a picture on, `u` takes back its colors, edge, size, position, opacity or the picture you picked, one step at a time. Config and the palette editor take `ctrl+z` and `ctrl+y` too, and the palette editor still takes `u`.
- **Pictures:** Click **Reset** at the end of a row, or press `=`, and that row alone goes back to its default.

#### All changes

- **Undo and redo:** `u` or `ctrl+z` takes back the last change to a picture's colors, edge, size, position or opacity, in Preview and while you try a picture on, and `ctrl+r` or `ctrl+y` makes it again. It works after you save, too. Config takes `ctrl+z` and `ctrl+y`, and so does the palette editor. In a terminal that passes them on, such as Ghostty, `cmd+z`, `cmd+shift+z` and `cmd+y` do the same.
- **Pictures:** A row you changed shows a **Reset** button to click, where only a mark showed and `=` was the one way back to its default.

## 1.2.142

### Make a palette from a picture! Plus light colors true to the character and measured colors kept as they are (ﾉ◕ヮ◕)ﾉ\*:･ﾟ✧

Is your favorite in no marketplace yet? Browse now leads to the [builder](https://ttheme.dev/builder), where a picture of a character becomes a palette of its colors. In this release:

- **Make one** in Browse's search opens the builder under the name you typed, and a picture makes the palette there
- The light side of a dark palette, and the dark side of a light one, keeps closer to the character's own colors
- `ttheme palette make` keeps the colors you measured on a character instead of moving them

Plus shorter command output, and contrast checks that count the cursor.

> A built-in palette you installed keeps its colors until you take its update, `⇡` in Browse.

#### New in this release

- **Browse:** When no marketplace has what you typed, **Make one** opens the builder under that name. Drop a picture of the character on it, and it makes a palette of its colors. The picture never leaves your browser.
- **Light and dark:** The pale background of a blue or a purple character no longer leans pink, and a golden one's is cream.
- **Shorter output:** `init`, `update` and the other commands print what they did and what is left for you to do.
- **Palette make:** A color you measured stays as it is wherever it reads as text, and the rest of the palette is filled in around it. ttheme no longer downloads base color schemes to start from.

#### Bug fixes

- **Preview and the palette editor:** A palette whose cursor is hard to see on its background no longer says it passes every contrast check, and `f` in the editor lifts that cursor.
- **Browse:** A search that finds nothing starts on the first thing you can do, not on a line where `enter` does nothing.
- **Tecolot:** After you pick a new default with ttheme off, the next `ttheme off` gives every open tab its own colors back.

#### All changes

- `init`, `update`, `default`, `off`, `add`, `mode`, `config`, `wire` and `marketplace` print less: what they did, and what is left for you to do. An update names a terminal to restart only when it needs one, and no longer shows the logo or what it kept. On Konsole, `add`, an update and a Browse save now say to restart it when a running one has a new or changed profile to read
- `ttheme palette make` keeps the colors you measured on a character as they are wherever they read as text, and fills in the rest of the palette around them. Before, it gave every ANSI color a set lightness and softened the vivid ones. A dark color put in an ANSI color is lifted until it reads instead of being refused, and ttheme no longer downloads base color schemes to start from
- The ttheme-palette skill is skill format 6, and an older copy asks to be updated before it starts. `ttheme palette measure` gives `chroma` in OKLCH, where 0.025 is about what 10 was, and `ttheme palette make --json` lists the colors a contrast check moved in `moved` instead of `turned`, sets `far` on any measured color that moved far, and has no `base`
- **Make one**, which Browse's search offers when no marketplace has what you typed, opens the [builder](https://ttheme.dev/builder) under that name instead of the guide. The builder starts from a picture now: drop one on it, and it makes a palette of its colors.
- When nothing matches what you typed in Preview or Browse, the search that opens starts on **Request a character**, one step from **Make one**. Before, the cursor stayed on the line that says nothing was found, where `enter` did nothing
- Preview and the palette editor count the cursor among the contrast checks. A palette whose cursor is hard to see on its background said it passes every one of them, and `f` in the editor lifts that cursor now
- The light side ttheme makes for a dark palette, and the dark side for a light one, keeps closer to the palette's own hues. The pale background of a blue or a purple character no longer leans pink, and a golden one's is cream. The built-in palettes get theirs from their marketplace, and one you installed keeps its colors until you take its update, `⇡` in Browse
- In Tecolot, `ttheme off` reaches every open tab again after `ttheme default` picked another palette while ttheme was off. Before, a tab from then went back to the palette Tecolot started with, ttheme took it for one without a palette, and an `off` typed in another tab passed it over

## 1.2.141

### A first init asks its questions again! It sets up the terminals you tick and installs the palettes you pick ヽ(\>∀\<☆)ノ

On a new machine `init` had asked nothing since 1.2.130 and went straight to a plan without a palette in it. In this release:

- A first `init` asks which terminals to set up, light, dark or system, and which palettes to install
- It sets up every terminal you tick, not only the one it runs in
- `ttheme init --prompt` asks the same questions on a machine where they were skipped

> Set ttheme up for the first time with a version from 1.2.130 to 1.2.140? An update does not ask again, so run `ttheme init --prompt` once.

#### Bug fixes

- **First `init`:** On a new machine it asks its questions again, so it sets up the terminals you tick and installs the palettes you pick. It also offers the `ttheme-palette` skill where you have a coding agent.

#### All changes

- A first `init` asks its questions again: which terminals to set up, light, dark or system, which palettes to install, and whether your coding agents get the `ttheme-palette` skill. Since 1.2.130 it asked none of them on a new machine, set up only the terminal it ran in and installed no palette. If that was your first `init`, `ttheme init --prompt` asks them now

## 1.2.140

### ttheme now follows each terminal's current versions! Plus tall pictures in shape and no more notification spam in WezTerm (ง\>ㅂ\<)ง ✧

Every terminal now has one oldest version ttheme works in, and `init` tells you when yours is behind it. In this release:

- Each terminal needs a current version, and `init` and `ttheme info` say so when yours is older
- WezTerm's stable release no longer stretches a tall picture sideways
- WezTerm's stable release no longer posts a notification for each step of a command

Plus the support page shows the oldest version under each terminal's name.

> Before you update: Ghostty needs 1.4.0, iTerm2 3.7.7, kitty 0.43.0 and Konsole 26.08.3 or later. The rest are under All changes.

#### New in this release

- **Terminals:** `init` does not set up a terminal it can tell is too old, and names the version you need. One you already set up stays as it is, but may show only part of a palette until you update it.

#### Bug fixes

- **WezTerm:** In the stable release, 20240203, a tall picture keeps its shape behind the text, and a command that takes a while no longer posts notifications. No WezTerm shows the progress bar any more.

#### All changes

- ttheme now works in each terminal's current versions only: Ghostty 1.4.0, iTerm2 3.7.7, kitty 0.43.0, WezTerm 20240203, Alacritty 0.14.0, Warp 0.2026.04.29, Terminal.app 2.15 (macOS 26), Windows Terminal 1.23, Konsole 26.08.3, Rio 0.3.1, Contour 0.7.0, Rex 1.0.1, Orca 1.4.295, Tecolot 0.99.22 and foot 1.26, or later. `init` does not set up one it can tell is older and says which version you need, and `ttheme info` says so too. Windows Terminal never tells its version, so check that one yourself. Konsole before 26.08.3, which had a way of its own to change a tab, may show only part of a palette or none
- WezTerm shows no progress bar while a command works: its stable release, 20240203, takes the bar for a notification and posted one for each step
- In WezTerm's stable release, 20240203, a tall picture shown whole behind the text is no longer stretched sideways

## 1.2.139

### ttheme share posts your palette with a screenshot! Plus Browse finds a series by any game inside it and an editor that fits narrow windows (ﾉ\>ω\<)ﾉ

`ttheme share` opens a post on X, Bluesky, Threads or the fediverse with your link in it, and copies a picture of the palette in a terminal for you to paste. In this release:

- `ttheme share` opens a post with your link and copies a screenshot of the palette
- Browse's search finds a series by a game, a song or a spin-off inside it
- The palette editor keeps every button in sight in a narrow window

Plus buttons and choices that look alike everywhere, a `ttheme-palette` skill that always matches your ttheme, and a fix for pictures in Warp.

#### New in this release

- **Share:** A list under the link opens a post that carries it on X, Bluesky, Threads or the fediverse, or prints the post's address where no browser opens. A picture of the palette in a terminal, in your font and over your picture for it, is copied for you to paste, or saved in your Downloads folder where the clipboard cannot take one. The QR code is gone, and `c` copies the link.
- **Browse:** The search finds a series by a work inside it: `동방홍마향` or `embodiment of scarlet devil` lists Touhou Project's palettes. `동방 프로젝트` and `보컬로이드`, which found nothing, list theirs.
- **Buttons and choices:** They match across Preview, the palette editor and Browse, so Apply no longer looks selected and Reset no longer looks disabled.
- **Skill:** The `ttheme-palette` skill comes with each release, so it always matches the ttheme on npm. If you added it with `npx skills add ttheme-project/ttheme`, add it again from the address under All changes.

#### Bug fixes

- **Palette editor:** In a narrow window the Scope choices wrap onto a second row instead of being cut off, and the buttons stay on one row.
- **Warp:** A palette's picture no longer goes missing where its themes with and without the picture were written at the same instant.

#### All changes

- The `ttheme-palette` skill reaches the Claude Code plugin and `npx skills` with each release instead of with every change to main, so it always matches the ttheme on npm. If you added it with `npx skills add ttheme-project/ttheme`, add it again with `npx skills add https://github.com/ttheme-project/ttheme/releases/latest/download/ttheme-palette.tar.gz`, and from then on `npx skills update` brings each release's skill. On a canary ttheme, `npx ttheme@canary init` is the way to a matching skill
- `ttheme share` no longer draws a QR code: it shows the link with a line on how to open and install it, and `c` copies the link
- `ttheme share` posts its link: a list under it opens a post that carries it on X, Bluesky, Threads or the fediverse in your browser, or print that post's address where no browser opens; the palettes' names head the link
- `ttheme share` adds a screenshot to a post: opening one copies a picture of the palette in a terminal, in your terminal's font and over your picture for it, so pasting puts it in the post, or saves it in your Downloads folder where the clipboard cannot take a picture; **Copy the screenshot** at the end of the list copies it without opening a post
- Buttons and choices match across Preview, the palette editor and Browse: Preview's EDIT buttons and the editor's Apply and Reset sit on the same gray as other buttons, so Apply no longer looks selected and Reset no longer looks disabled, **← Back** in Browse's search is a button too, the editor's Color / Relations, Scope and Hex / OKLCH choices slide like the tabs, and `ttheme unpin` bolds its keys
- The palette editor's Scope choices wrap onto a second row in a narrow window instead of being cut off, and below 140 columns its picture button reads **Picture**, or **▣** with the count, so the buttons stay on one row
- Warp no longer drops a palette's picture where ttheme wrote its themes with and without the picture at the same instant, as a fast computer can
- Browse's search finds a series by a game, a song or a spin-off inside it: `동방홍마향` or `embodiment of scarlet devil` lists Touhou Project's palettes, and `동방 프로젝트` and `보컬로이드`, which found nothing, list theirs

## 1.2.138

### ttheme works in Tecolot! Plus a canary channel and palettes by full name from any marketplace (ﾉ\>ω\<)ﾉ

Tecolot gets ttheme's own themes for Light Mode and Dark Mode, so its new tabs open on your default palette and every tab changes as in any other terminal. In this release:

- Tecolot opens new tabs on your default palette and follows the Mac's appearance under `system`
- `npx ttheme@canary init` follows the newest build of main
- `ttheme add` takes a palette by its full name from any marketplace, added or not

Plus `ttheme off` gives Tecolot's tabs back the themes your profile picked.

#### New in this release

- **Tecolot:** `init` writes the themes `ttheme light` and `ttheme dark`; once a profile picks them, new tabs open on your default palette, `ttheme use`, pins and the bare `ttheme` change a tab, and `system` follows the Mac's appearance.
- **Canary:** `npx ttheme@canary init` installs the newest build of main and keeps updating from canary until `npx ttheme@latest init` brings it back to the weekly release.
- **Add:** `ttheme add alice@pastel/dusk` installs a palette by its full name from any marketplace the index lists, even one you never added, without adding that marketplace.

#### All changes

- ttheme works in Tecolot: `init` writes the Tecolot themes `ttheme light` and `ttheme dark`, your default palette for Light Mode and for Dark Mode, and one theme for each palette in each mode, so once Tecolot restarts and a profile picks `ttheme light` for Light Mode and `ttheme dark` for Dark Mode a new tab opens on the default. `ttheme use`, pins and the bare `ttheme` change a tab as in any other terminal, and the tab follows focus. `system` follows the Mac's appearance there: Tecolot switches new tabs, and tabs you never painted, between the two themes itself, and ttheme repaints the rest right away. Tecolot reads its themes only when it starts, so `ttheme default` and a switch between light, dark and system reach its new tabs once it restarts, and `ttheme default` says so. `ttheme off` gives every open tab the themes your profile picked before ttheme's, and new tabs open on them once Tecolot restarts. A tab using another palette gets it back right after a switch of the Mac's appearance, which puts Tecolot's theme back on every tab.
- `npx ttheme@canary init` installs the newest build of main, and it keeps updating from canary until `npx ttheme@latest init` brings it back to the weekly release
- `ttheme add alice@pastel/dusk` takes a palette by its full name from any marketplace the index lists, even one you never added, and installs just that palette without adding the marketplace

## 1.2.137

### ttheme knows the terminal it runs in, even one opened from another's tab! Plus kitty's progress bar and pictures cropped in place in iTerm2 ヽ(・∀・)ﾉ

A terminal started from another's tab keeps that tab's variables, and ttheme used to take it for the one it came from. Now, only where the clues disagree, it asks the terminal once. In this release:

- A kitty or Alacritty opened from a Ghostty tab is no longer taken for Ghostty
- kitty 0.39 and later shows ttheme's progress bar while a command works
- iTerm2 3.7.7 and later crops a picture in place

Plus Terminal.app and foot color selected text with the palette, and `ttheme info` names kitty's and foot's version.

#### New in this release

- **Progress bar:** kitty 0.39 and later shows ttheme's progress bar in the tab while a command works.
- **Pictures:** In iTerm2 3.7.7 and later, find and the editor crop a picture where it scrolls off in place, without cutting a band first.
- **Selection:** Terminal.app and foot color selected text with the palette's text color too, as kitty, WezTerm, iTerm2 and Contour already did.
- **Info:** `ttheme info` names kitty's and foot's version, and iTerm2's inside tmux too.

#### Bug fixes

- **Detection:** A terminal started from another's tab, such as kitty or Alacritty from Ghostty, is no longer taken for the one it came from, where before ttheme treated it as that terminal and reloaded that one instead.

#### All changes

- A terminal started from another's tab, such as kitty or Alacritty from Ghostty, is no longer taken for the one it came from
- Terminal.app and foot color selected text with the palette's text color too, as kitty, WezTerm, iTerm2 and Contour already did
- kitty 0.39 and later shows ttheme's progress bar while a command works
- `ttheme info` names kitty's and foot's version, and iTerm2's inside tmux too
- In iTerm2 3.7.7 and later, find and the editor crop a picture where it scrolls off in place, without cutting a band first

## 1.2.136

### Presets keep a whole ttheme for home and one for outside! Plus a Pictures switch, one sliding track for every choice and keys marked in place (ﾉ\>ω\<)ﾉ ✧

A preset carries its own settings, pins, default palette and on or off, and switching to one changes every tab at once, so home and outside each keep theirs. In this release:

- Presets switch every tab to their own settings, pins and default palette
- Pictures in Config takes every picture off at once
- One sliding track answers every question, and `?` marks each key where it works

Plus keys read the same on every screen, leaving Browse asks Apply, Review, Discard or Stay, sliders glide to their new place, and a tab with Tab color off gives its color up.

#### New in this release

- **Presets:** `ttheme preset outside` switches every tab to a preset with its own settings, pins, default palette and on or off; the first time a name comes up ttheme asks, then makes it from the preset on. **Preset** is Config's first row, where `enter` switches, **New preset** makes one and `bksp` deletes one.
- **Config:** **Pictures** takes every picture off at once, so tabs and the try-on show palettes' colors alone; turn it off in a preset to keep characters off screen outside.
- **Help:** `?` first marks each key on the thing it works on in the hub, the palette editor and find, and `?` again lists every key, written the same way on every screen.
- **Browse:** Leaving with something picked lists the changes and answers Apply, Review, Discard or Stay; Apply installs right there and goes on to where you were going.

#### Bug fixes

- **Tab color:** With Tab color off, an iTerm2 or Windows Terminal tab that wore its palette's color gives it up the next time ttheme paints the tab, where before it kept the color.

#### All changes

- `ttheme preset outside` switches every tab to a preset, its own settings, pins, default palette and on or off, so home and outside each keep theirs. The first time a name comes up ttheme asks, then makes it as a copy of the preset on; `ttheme preset default` goes back to what you had. While a preset is on, a pin, `ttheme default`, `off`, `light` and ten settings that shape how tabs look and what ttheme downloads go into it; your danbooru account, keys, lists and find's filters stay the same in every preset.
- **Pictures** in Config (`TTHEME_BG=off`) takes every picture off at once, so every tab and the try-on in `ttheme` show palettes' colors alone, while the panel's Pictures row and find still show pictures you open. Turn it off in a preset to keep characters off screen outside.
- **Preset** is the first row of Config, and `ttheme preset` alone opens it: `←` `→` choose a preset, each shown with its mode, default palette and pins, `enter` switches to it, **New preset** makes one and `bksp` deletes one.
- With **Tab color** off, an iTerm2 or Windows Terminal tab that wore its palette's color gives it up the next time ttheme paints the tab, where before it kept the color.
- The tab bar over Preview, Browse and Config no longer ends with the next tab's name, and the help says tab and shift+tab switch tabs.
- The tab bar is one track now: its highlight slides over to the tab you switch to, and the key bar names `tab` for it. In Preview, Browse and Config `?` first marks each key on the thing it works on, the tabs, the search box, the row you are on and the Group button, and `?` again lists every key. The Group button and the marketplace list no longer carry their key beside them.
- The same sliding track now answers every question and picks every one-of-a-few: leaving or removing in Browse, leaving Config, leaving the palette editor, where to apply or pin in Preview, what to unpin, the picture's Colors and Edge, find's sites and the sample's scenes. ←→ moves the highlight and enter answers; y, n and esc still answer at once.
- A slider's knob glides to its new place too, in the picture's Size and Opacity and the palette editor's L, C, H and contrast bars, and Preview's Group menu unrolls from its button and rolls back up into it.
- Leaving Browse with something picked lists the changes above the question and answers Apply, Review, Discard or Stay; Apply installs right there and, once it is done, goes on to where you were going.
- `?` works the same in the palette editor and in find as in the hub: first it marks the keys in place, again it lists them all. The editor's Contrast box, its versions and its sample tabs no longer carry their keys beside them.
- Keys read the same way on every screen. On a Mac only ⌃ ⌥ ⇧ ⌘, the arrows and ⌫ turn into symbols, written together as `⌃J` or `⇧tab`, and enter, esc, tab, page up and down, home and end stay words, where before they were ↩ ⎋ ⇥ ⇞ ⇟ ↖ ↘ and `⌃ + j`. In the list of keys a `/` stands between keys that do the same thing, a space between a pair such as `pgup pgdn`, and help closes with `esc`. `?` marks the tab bar once, with the word tab after its last tab, and in the palette editor it marks the Apply, Reset, Pictures and Export buttons, the changed filter, the Color / Relations switch and the color picker's contrast row, which no longer carry their keys beside them; the picker's border no longer repeats the key bar.

## 1.2.135

### find asks for your danbooru account once, by name! Plus a regrouped Config and tab-only switching (ﾉ\>ω\<)ﾉ

danbooru asks every request to carry your user id, and find took the number only from danbooru's own tab and saved whatever was typed; now it asks once, takes your username, number or profile's address, and shows the account it found before you save. In this release:

- find asks for your danbooru account once and shows it before saving
- Config groups its settings by type, with the sections listed beside them
- Only tab and shift+tab switch between Preview, Browse and Config

Plus find no longer searches zerochan.

#### New in this release

- **find:** The first time find opens, a box asks for your danbooru account by username, user number or profile's address, looks it up and shows its name and number before you save, with a link to danbooru's notice on why it asks. **Skip** leaves danbooru out and stops the asking.
- **Config:** Settings sit in sections by type, General, Appearance, Interface, Network, find's Sites, Filters, Quality and Results, and Advanced; `pgup` `pgdn` jump a section, and wide windows list the sections on the left with the Help box at the bottom.

#### Bug fixes

- **find:** A mistyped danbooru number no longer goes out as someone else's account: find saves only a number it found, or one typed where danbooru stops the lookup.

#### All changes

- Only `tab` and `shift+tab` switch between Preview, Browse and Config. `←` `→` no longer leave Preview, and `←` no longer leaves Browse's list of marketplaces; in Preview they open and close a work, as in Browse and init's list.
- Config groups its settings by type: General, Appearance, Interface, Network, find's Sites, Filters, Quality and Results, and Advanced, and `pgup` `pgdn` jump a section. From 100 columns on, the sections stay listed on the left and the middle shows the one you are in, and where the window has room the Help box sits at the bottom. Settings read more plainly too: **Palette notice**, **Edge** (sticker or cut), **Key labels**, **Site addresses**, and in find **Hide content**, **Hide kinds**, **Start with**, **Duplicates**, **Remove background** and **Danbooru ID**.
- find no longer searches zerochan, which asked every request to carry your zerochan username and often failed to answer a search. **Zerochan username** is gone from the settings. A palette from a marketplace leaves its zerochan pictures out; one of your own that names a zerochan picture needs that `[[picture]]` taken out before `ttheme edit` or `ttheme share` take it again.
- find asks for your danbooru account the first time you open it, in a box that takes your username, your user number or your profile's address. It looks the account up and shows its name and number before you save, so a mistyped number does not go out as someone else's; where danbooru stops the lookup, a number is saved as typed. **Skip** leaves danbooru out and stops the asking; opening the danbooru tab asks again, and **Danbooru ID** in Config holds the number.

## 1.2.134

### Updates reach the tabs you already have open (｡•ᴗ•｡)

An update used to leave every open tab on the version it started with, so `ttheme` there asked for a new terminal; now each tab moves to the new version at its next prompt and keeps its colors, its pins and its shell. In this release:

- Open tabs move to a new version at their next prompt
- Picking a color keeps the rest of the sample at full strength
- Undo and redo on the site's builder work under any input source

#### New in this release

- **Updates:** A tab opened before an update moves to the new version at its next prompt and keeps its palette, its pins and the terminal's shell integration, where `ttheme` used to ask for a new terminal.
- **Palette editor:** Picking a color leaves the rest of the sample at full strength, and the editor and the site's builder still show where the color is used.

#### Bug fixes

- **Site:** Undo and redo on the builder (⌘Z, ⇧⌘Z) work with a Korean or other non-Latin input source on.

#### All changes

- Picking a color in the palette editor and on the site's builder leaves the rest of the sample at full strength; the `w` key and the builder's "Show where it's used" switch, which faded what did not use the color, are gone. The editor still underlines where the color is used, and the builder still lists it.
- Undo and redo on the site's builder (⌘Z, ⇧⌘Z) work with a Korean or other non-Latin input source on, as ⌘K already did.
- A tab opened before an update moves to the new version at its next prompt and keeps its palette, its pins and everything in the shell, where `ttheme` used to stop with "Open a new terminal". The prompt no longer announces the update either.
- Every docs page on the site opens with a note that the docs are still being reviewed, and its "Help with the Docs" link opens a new Docs issue form with the page filled in, to say what was hard to follow.

## 1.2.133

### Search finds adult works too! Plus their characters and casts (・ω・)

Search used to leave out every work rated for adults and every character only such works have, so a visual novel like Dohna Dohna found nothing by any name; now they come up like any other work. In this release:

- Search in Browse finds works rated for adults, by any of their names
- Characters only adult works have are found too
- The site's work pages list those works and their casts

#### New in this release

- **Search:** Works rated for adults and their characters show up in Browse's search and on the site, where they used to be left out.

#### All changes

- Search and the site's work pages also find adult works and their characters, such as visual novels for adults, which they used to leave out.

## 1.2.132

### Palettes stay in your system's light or dark! Plus a steadier switch between them (・ω・)

A Ghostty that had just started could tell ttheme light for a moment before it learned the system was dark, and every palette you put on after that could stay light until the system's appearance changed again; now every switch ends in the mode the system is in. In this release:

- Every palette you put on shows in the system's light or dark, right after Ghostty starts too
- A light or dark switch that turns back while ttheme follows it ends in the mode the system is in
- Updating puts a palette stuck in the other mode back in yours

#### Bug fixes

- **Light and dark:** With the mode on `system`, palettes you put on no longer come up light in a dark system after Ghostty starts, and a switch that turns back halfway ends in the system's mode.

#### All changes

- With the mode on `system`, every palette you put on shows in the light or dark mode the system is in. Before, a Ghostty that had just started could tell its first tab light for a moment before it learned the system was dark, and the mode change that started then could leave every palette but the default in light while ttheme took itself to be in dark, until the system's appearance changed again.

## 1.2.131

### Keys you type stay yours while other tabs change! Plus steadier Ghostty pictures, light and dark in every tab, and Warp keeping up (ﾉ\>ω\<)ﾉ

When another tab changed the palette, a pin or the light or dark mode, a tab waiting at its prompt could lose what its terminal was reporting to it, so the next key you typed there beeped or typed stray characters; now that tab leaves the report to be read first. In this release:

- Keys you type stay yours when another tab changes the palette, a pin or the mode
- Ghostty shows the right picture as you switch tabs around `ttheme off`, `ttheme on` and a new default
- With the mode on `system`, every tab follows light and dark, in Ghostty, Orca and foot too

Plus Warp keeping the front tab's palette when the appearance changes and following you to every tab, and Terminal.app keeping the settings of a program you start in a new tab.

#### Bug fixes

- **Typing:** A tab waiting at its prompt no longer swallows what its terminal is reporting when another tab changes the palette, a pin or the mode, so the next key you type there no longer beeps, types stray characters or acts as Alt.
- **Ghostty:** A tab you open or switch to around `ttheme off`, `ttheme on` or a new default shows the picture it should, and a tab running a program while ttheme is off no longer keeps another tab's picture.
- **Light and dark:** With the mode on `system`, every open tab follows a switch, and tabs in Ghostty, Orca and foot hear every change while they wait at their prompt.
- **Warp:** The tab in front keeps its palette when the appearance changes, and the palette follows you to another tab every time.
- **Terminal.app:** A program you start as a new tab opens keeps the terminal settings it set, so Enter no longer arrives as a line feed that ttheme's own screens read as the down arrow.

#### All changes

- In Warp with the mode on `system`, the tab in front keeps its palette when the light or dark appearance changes. Before, a tab behind that heard the change after it was already made could sync the mode again and put the default palette over the tab in front about a second later.

- In Ghostty while ttheme is off, a tab you switch to that wears no palette now shows no picture even when a program runs in it. Before, it could keep the picture of a tab where you had used a palette, until its own prompt came back.

- In Terminal.app, a program you start right as a new tab opens keeps the terminal settings it set. Before, the picture work ttheme starts in a new tab could put back the tab's earlier settings when it finished, so Enter could arrive as a line feed, which ttheme's own screens read as the down arrow.

- In Ghostty, the picture now stays when `ttheme on` or a new default lands just as you switch tabs. Before, ttheme could read the tab you switched to against the palettes from before the change and take its picture down.

- When another tab changes the palette, a pin or the light or dark mode, a tab waiting at its prompt no longer swallows what its terminal was reporting to it at that moment. Before, the next key you typed in that tab could beep and type stray characters, or act as Alt with that key.

- In Ghostty, a tab you open or switch to right after `ttheme off` or a new default now shows the picture it should. Before, within about half a second of the change ttheme could still put up the old default's picture, and on a tab running a program it could leave that tab's colors on after `ttheme off`.

- With the mode on `system`, every open tab now follows a switch between light and dark. Before, a tab that was handling a report from its terminal at the moment the other tabs were told to switch kept the old mode until its next prompt.

- With the mode on `system`, a tab in Ghostty, Orca or foot now hears every change of the system's light or dark appearance while it waits at its prompt. Before, the terminal's answer to the tab asking where focus is could arrive first and keep the tab from listening for the appearance until its next prompt.

- In Warp, the palette now follows you to another tab every time. Before, a switch Warp wrote to its session at the very moment ttheme looked could go unseen until Warp wrote again, leaving the tab you switched to in the palette of the one you left.

## 1.2.130

- `ttheme` has a third tab, **Config**, next to Preview and Browse: every setting `config.zsh` holds, in six sections, with a panel that explains each choice of the setting under the cursor, when it takes effect and its default. `←` `→` change a setting, `space` ticks one choice of a setting that takes several, `enter` on a text or a number types it and typing filters the list; changes wait, marked `•`, until `enter` saves them all, and leaving with changes asks first. Saving a **Mode** repaints every tab and a **Blur** or **Sticker** draws every picture again right there, and **Mouse**, **Help box**, **Key symbols** and **Search hint** change in Config before you save. A setting your shell sets itself, exported or assigned in `.zshrc`, shows as from shell and stays as it is, save **Mode**, **Blur**, **Sticker** and **Colors**, which ttheme reads from `config.zsh` alone. `alt+c` in Preview now opens Config, and does nothing in `ttheme pin`, which has no tabs. Before, `alt+c` opened a panel of nine settings under Preview's list, and the other settings were only in `ttheme config`.
- Every open tab now reads `config.zsh` again at its next prompt once it changes, so a setting saved in Config or `ttheme config` reaches the tabs already open, and a setting the shell sets itself keeps its value. Before, the settings other than the mode reached only tabs opened afterwards.
- The mark `>ω` draws its eye as two straight bars now: the upper one, in the palette's foreground, lies whole over the lower one, in its selection color, and its round end is the eye's point. It changes everywhere the mark shows, from ttheme.dev's header, tab icon and palette marks to the CLI's banner, `init`'s intro and its palette cards, and the README. The one-cell `>ω` in the hub's tab bar and on `init`'s palette cards now draws its `>` in the foreground too, the upper bar's color. Before, the lower arm, in the foreground, wrapped round the point and the upper one, in the selection color, ended on it, and the one-cell `>` took the selection color.
- The mode that follows the system's light or dark appearance is now called `system`: `ttheme system`, `init`'s mode question, the **Mode** row in `ttheme`, `TTHEME_MODE=system` in `config.zsh`, and the mode switch on ttheme.dev. Before, it was `auto`. A `config.zsh` or an exported `TTHEME_MODE` that still says `auto` keeps following the system, as `system`.
- `init` now ends with "Open a new terminal to start using ttheme!", and so does an `init` that updates. So do the notices a tab already open shows once a newer ttheme is installed, at its prompt and when you type `ttheme` there. Before, they said to run `exec zsh` in that tab, `init` also `exec bash -l` or `exec fish`.
- `init` no longer asks about a default palette. With more than one palette in a terminal that shows colors at once, it opens `ttheme` to pick one once installed, and otherwise every tab uses the first palette, as the question's answer did by default; an `init` that sets ttheme up again keeps `ttheme off` where it was. Before, it asked "Pick a default palette in ttheme once installed?" or "Use <palette> in every tab?".
- `init` run again now asks only the questions it has not asked before, and with none left it updates ttheme and keeps everything as it is. `init --prompt` asks every question again, starting from what you chose. A setup made before this version counts as having answered all four, since its `init` asked them. Before, a second `init` asked "Update to … and keep all of it?" and, on No, every question again.
- `ttheme update` now updates ttheme alone, and `ttheme marketplace update [marketplace…]` fetches your marketplaces and the list of works again. Before, `ttheme update [marketplace…]` did both, ttheme first.
- When `init` has questions you have not answered, which a newer ttheme can leave, `ttheme update` and the commands ttheme runs outside the shell, such as `add` and `marketplace`, end with "init has questions you have not answered: `ttheme init` asks them". A first `init --yes` counts every question as answered with its default; on a setup that is there already, `--yes` answers nothing new. `init --prompt --yes` is refused, since one asks every question and the other none.
- On ttheme.dev, a header menu now stays open while the pointer heads down into it, even across the other menu names on the way, and the menus open and close after 50 ms. Before, passing over another name on the way switched to that menu, and the menus waited 120 ms to open and 260 ms to close.

## 1.2.128

- In the palette editor, **Save** is now **Apply**, which sits with **Reset**, **Picture** and **Export** in a new **Actions** section of the Colors panel: it saves the colors and uses the palette in this tab, from preview's **Edit palette**, `ttheme edit` and `ttheme new` alike. A new **Versions** panel on the right lists the colors you applied before, newest first, and the original; `[` `]` or a click load one, and `u` takes it back. Before, the buttons sat in the top bar and saving left the tab on the palette it wore.
- In the palette editor, the help box now stays while you inspect the mock terminal or tune a color, a second click on the inspected spot or a click anywhere else closes the inspector, and the inspector shows `●` and `✗` for its colors and keeps the terminal's own colors while you change the palette's. A changed color that fails a check now shows `●` and `✗` side by side, and the contrast checks use short names such as `fg on bg`. Colors now read as OKLCH in one form everywhere in the editor and in preview's palette box, such as `0.73 0.173 11`, and the picker offers Hex and OKLCH, without RGB, as ttheme.dev's builder now does too; preview's box also shows `●` and `✗` side by side. The box about the chosen color under the Colors panel is gone. Before, the help box vanished in those modes, only `esc` or `i` closed the inspector, its frame and text took the palette's colors as you changed them, and `✗` hid `●`.
- In find's try-on, the post, source and artist links now sit in a **Source** panel right under the **Picture** panel, and take the cursor from the keys too: `↓` past **Opacity** (or `↑` from **Pictures**) reaches them, `←` `→` choose one and `enter` opens it in your browser, as a click did. `↑` `↓` move between the Post, Source and Artist rows and `←` `→` between an artist's pages. The panel the cursor is in is the one drawn in the accent color, and a link under the mouse lights up as a whole, as in preview's EDIT panel. Before, the links sat above the sample at the top left and only the mouse opened them. Where the window is too short for the panel, they stay at the top left.

- In preview, `enter` on a palette now opens its EDIT panel on the palette's colors, and `enter` there, on a picture row or on **Apply**, saves and asks where the palette goes (**Default** or **This tab**). On a button such as **Edit palette**, `enter` presses it instead, and `shift+enter` asks where from anywhere in EDIT or straight from the list. `←` `→` and `tab` switch between Preview and Browse, `←` in Browse's list comes back, and `enter` or `space` opens and closes a work. The full-screen sample is now the **Preview palette** button in EDIT, where `←` `→` switch the scene and `enter` or `esc` go back to EDIT. Each link of the picture's credit and of its artist's pages in EDIT, such as pixiv, x or fanbox, now takes the cursor, `←` `→` move between them, and `enter` or a click opens it in your browser, in every terminal. A double-click on a palette opens EDIT as `enter` does. Before, `enter` and a double-click asked where at once, `→` or `ctrl+e` opened EDIT, `←` `→` folded works, `tab` opened the sample from the list, and those links opened only through your terminal's own link click, the artist's pages hidden where the terminal draws no links.

- In preview's EDIT panel, a **Search picture** button now sits right under the palette's pictures: `enter` on it or a click opens find. Before, find opened only from the `f` key or, with no picture yet, from the empty tile.

- The picture strip in preview's EDIT panel and in find's try-on now shows up to 5 pictures, drawn a row shorter where 5 would not fit otherwise, and a click on one picks it, its frame lighting up under the mouse. Before, it showed 3 and the mouse did nothing on them.

- find's try-on is now one screen, badged **PICTURE (PREVIEW)** wherever the cursor is in its panel, and `i` (details), `o` (open the post), `y` (copy the credit) and `v` (paste a picture) work from every row. Before, the badge switched between PICTURE PREVIEW and PICTURE EDIT as the cursor moved between the Pictures row and the tuning rows, and those keys worked only on the Pictures row.

- In preview's EDIT panel, the picture's links at the top of the **Picture** box now read as two named rows, **Source** (its page and post) and **Artist** (each artist's name and pages), lined up with the tuning values below. Before, the two rows had no names and the artist's name sat in front of the post links.

- In find's try-on and preview's EDIT panel, only the row the keys act on is marked now. With the cursor on a credit link, its row (Post, Source or Artist) gets the `▶` and the Pictures row loses it, and the frame of the picture in use is lit only while the cursor is on the Pictures row, where `←` `→` change it. Before, the Pictures row kept its `▶` while a link had the cursor, and the picture's frame stayed lit wherever the cursor was, so it looked as if the arrows would change the picture.

- The badge at the left of every key bar now names where you are, then the mode you opened there in brackets, and moving the cursor no longer changes it: find's grid is **PICTURE (SEARCH)**, its settings **PICTURE (SETTINGS)** and its account dialog **PICTURE (ACCOUNT)**, typing a tag after `/` is **PICTURE (TAG)**, with only the keys that work while you type, Browse's search is **BROWSE (SEARCH)** and its questions **BROWSE (REMOVE)** and **BROWSE (LEAVE)**, preview's settings and group menu are **PREVIEW (SETTINGS)** and **PREVIEW (GROUP)**, the sample opened from EDIT is **EDIT (SAMPLE)**, and the keys list is **HELP** after the screen it opened on, such as **BROWSE (HELP)**. Before, these read PICTURE SEARCH, SEARCH, SETTINGS, GROUP, PREVIEW (SAMPLE) and HELP, and Browse's questions just BROWSE.

- Messages in preview and find, such as `Saved` or `Fetching …`, now show on their own line just above the key bar, which every screen keeps free for them, and the bar keeps its keys. Before, a message took the key bar's place until it went. While a picture is drawn again after a change to its **Colors** or **Edge**, the spinning frame around it in the strip is the only sign, and nothing is said once it shows.

## 1.2.127

- Applying your changes in Browse no longer uninstalls a palette you added in another tab while Browse was open. Browse now applies only what you picked or dropped in it, on top of what is installed at that moment. Before, it installed exactly the list it showed, so a palette added elsewhere in the meantime was taken off again and its theme files removed.
- `ttheme sync`, which ttheme also runs by itself when your system switches between light and dark under `auto`, no longer puts back the palettes and default you had when it started. It now writes what is installed when its redraw of the pictures ends. Before, a default you set or a palette you added in another tab while it ran was undone in every tab and in new tabs until the next change.
- Pinning or unpinning no longer drops a pin you set in another tab while `ttheme pin` or `ttheme unpin` was open. Both now read your pins again just before they save. Before, they saved the pins as they were when they opened.
- In preview, an `enter` that arrives before the **Default** / **This tab** question is on the screen, such as the second of two quick presses, no longer answers it: the question waits for a key you press once you can see it. The **Reset?** confirmation in preview's EDIT panel works the same way. Before, two quick presses made the palette the default for every new tab, or reset a tuning, without the question ever showing.
- Pressing `ctrl+c` again while preview is closing no longer leaves your terminal stuck in preview's modes, with the mouse reporting, the cursor hidden and what you type not echoed. That `ctrl+c` now only stops preview waiting, such as for a settings change still being applied, and preview still finishes closing. Before, a second `ctrl+c` during a slow close stopped the close halfway.
- In Orca and Windows Terminal, keys you type in preview right after you change the mode or edit a palette from it, while ttheme waits for the terminal's reload, now go to preview. Before, preview never saw them: they were typed at your prompt once preview closed, where an `enter` among them ran the line.
- In foot, after `ttheme off`, a tab preview passed over palettes in, or a pinned folder you left, now gets back the colors `off` gave it. Before, it went back to the palette foot's config held when the window opened, while ttheme believed the tab wore none.
- In Terminal.app, moving on in preview or `ttheme pin` while a picture is still being laid out no longer switches the tab back to the palette you left, and one slow answer from Terminal, such as while macOS asks you to allow automation, no longer makes every later switch act on the answer meant for the one before. Before, the tab could end on the palette you moved away from while ttheme believed it wore the one you picked.
- In Orca, Windows Terminal, Rio and Konsole, after you save a setting such as the mode in preview, or edit a palette from it, the tab now shows the palette preview is on. Before, preview painted back the palette you had opened it on, and in Orca and Windows Terminal the terminal's reload then dropped the tab to the terminal's own theme while preview believed it still showed its palette.
- In Browse, a marketplace you add from Search with `space` and that arrives after you have left Search no longer takes the cursor, the panel and the tab's colors away from the card you went on to. It still joins the list. Before, a slow download pulled you back to it wherever you were.
- In find, a post that joins a set you unfolded no longer moves the cursor onto another post. The cursor stays on the post it was on. Before, every later tile shifted one place while the cursor kept its place, so it landed on the next post, and the try view's `enter` then did nothing.
- In find's try view, an `enter` pressed while the picture is still loading now installs it as soon as it shows, as long as the cursor stays on it. Before, that `enter` did nothing and said nothing, so opening a post and installing it with a quick `enter enter` installed nothing.
- In preview, `esc` and a letter you type right after it are now `esc` and then that letter. Before, a letter within 50 ms of `esc` was read as alt with that letter: `u` started an update when one was waiting, `c` opened the settings and `g` the group menu, and any other letter was lost along with the `esc`, `O`, `P` and `X` with the keys you typed right after them too. alt with a letter, which your terminal sends in one go, works as before.
- Closing preview with `esc` and pressing an arrow right after no longer leaves `[B` or the like at your prompt. The arrow now reaches the shell as an arrow.
- In find, Browse and the palette editor, `esc` and a letter you type right after it are now `esc` and then that letter as well. Before, a letter within 30 ms of `esc` was read as alt with it: `esc` then `c` in find's settings saved them and searched again, `esc` then `v` attached the picture on your clipboard, and `esc` then `u` in Browse started an update.
- Over SSH, leaving find, Browse or the palette editor for preview or the prompt no longer lets the mouse reports still on their way land there as typed text or stray clicks. Before, ttheme waited for them to arrive and dropped them only when the mouse reported every move, which it never does over SSH.

## 1.2.126

- In kitty, WezTerm, iTerm2 and Contour, a tab wearing a palette other than your default now draws selected text in that palette's text color, and in kitty the letter under the cursor in its background, as the palette's own theme does. Before, both stayed in your default palette's colors, which could be hard to read on the other palette's selection or cursor. Ghostty and Rio take no selected text color from a program, so there a tab keeps your default palette's.
- In iTerm2, kitty, Konsole 26.08.3 or later and Windows Terminal, each tab in the tab bar now takes the cursor color of the palette it wears, so you can tell your tabs' palettes apart at a glance. iTerm2 and Konsole carry it in each `ttheme:` profile and kitty in ttheme's watcher, so turning it off gives your own tab colors back exactly; Konsole takes a change once it restarts. In Windows Terminal a tab whose profile sets its own `tabColor` keeps it, and a color you pick by hand always wins. Set `TTHEME_TAB_COLOR` to `off` in `ttheme config` to leave tabs to your profile and config.
- While a command such as `add`, `update` or `sync` waits on a download or a redraw, the tab shows a progress bar where your terminal draws one: Ghostty 1.2 or later, iTerm2 3.6.6 or later, a WezTerm build from February 2025 or later, Windows Terminal, Rio, Contour and Konsole 26.04 or later. It fills as pictures download and marketplaces answer, and it goes away when the wait ends, even on `ctrl+c`. kitty gets none yet: it tells a program no version, and kitty 0.37 or earlier would post the bar as a notification.
- `ttheme share` now shows the QR code first and the link under it, so the link is the last thing on the screen, and `c` copies it. For a marketplace, `c` copies the `ttheme marketplace add` command that adds it. The line under the link says whether it went to your clipboard, to tmux's buffer or, over SSH, to your terminal, which ttheme cannot see land, and `enter` or any other key closes. Before, the link came first and could scroll away above its QR code, and you selected it by hand.
- `ttheme info` ends with `c` to copy the whole report for a bug report, and `enter` closes it. Into a pipe it prints the report as before.
- In find, `y` copies a line that credits the artist of the post under the cursor, or of the picture you try on, the way it already does in the picture panel. There, `y` over SSH or inside tmux now says where the credit went, to your terminal's clipboard or to tmux's buffer, where it used to say "Copied" though ttheme could not tell it landed.
- Copying in the palette editor now goes through your system's clipboard, so a share code, the add command or the set file copied inside tmux arrives, and `c` on a color puts it on the clipboard as well as for `v`. The status says where a copy went. Before, the editor sent the copy only as a request to the terminal, said "Copied" whether or not it landed, and inside tmux nothing landed.
- The picture panel in preview and find has an **Edge** row that picks, for one picture, how it is cut: **original** draws the whole picture with its own background, **cut** the cut-out without the white edge and **sticker** with it. A picture keeps the edge you pick when **Sticker** in `alt+c` changes, marked `↺` on the row, even the one it already shows, and `=` there puts it back on the setting; the others follow the setting as before. A choice that would change nothing, such as **sticker** on a picture that fills the window, is struck through and says why when you pick it. On a picture that was never cut, **cut** and **sticker** cut it out on your Mac first (macOS 14 or later). Before, the white edge was one setting for every picture, and the whole picture came back only by installing it again from find with `x`.
- When a picture cannot be cut out, preview and find now say why: Vision found no subject in it, or Vision did not run on this Mac, with Vision's own reason. Before, a picture with no subject failed with an error from inside the cutting script, and every failure read the same.
- On macOS 13, find no longer offers to cut a picture out, and its filters no longer show **Remove bg**: cutting out needs macOS 14. Before, both were there and a cut failed.
- A pin can carry one of its palette's pictures. In `ttheme pin`, move to a picture on the panel's Pictures row with `,` and `.` (and `s`, which in `ttheme pin` keeps the picture for the pin) before you press `enter`: the folder or host then shows that picture, while the palette keeps its own everywhere else, so two folders can wear the same palette with different pictures. `ttheme pins` and `ttheme unpin` name the picture beside the palette. Before, a pin named only a palette and always showed the picture the palette had. In Konsole and Terminal.app a newly pinned picture shows once the app restarts, and a pin whose picture you delete shows its palette's own picture again.
- In Warp, a palette whose theme file for the mode you are in is missing no longer leaves `theme = ` empty in `settings.toml`. Warp refused that file and stopped taking palettes, and the theme ttheme keeps for `ttheme off` was lost with it. Now the theme stays as it was.
- A tuning can no longer turn a palette into its other mode. Before, a dark palette tuned to a light background was filed as a second light one: in Warp the tab kept going back to an older copy of the palette without its picture, and once that copy was gone Warp lost its theme. The editor now refuses to save such a tuning and says to switch to `light`, and a tuning like that saved before is not worn.

## 1.2.125

- On ttheme.dev, the landing ends with two new parts before its footer. Special thanks is set like an anime's ending credits: James Brooks, who handed over the name `ttheme` on npm, everyone who has contributed, and you. Under it, a terminal window sums ttheme up the way a fetch tool would: the mark, a few facts, the palette's sixteen colors and a prompt where `npx ttheme init` types itself in when you point at it, or by itself on a touch screen.
- A palette's picture no longer jumps when ttheme's own copy of it gives way to your terminal's. In Ghostty, preview leaves the picture the tab already shows alone, so switching between preview and Browse or leaving preview keeps it still, and a copy of another palette's picture sits where Ghostty would put it: its padding is now read through every file your config pulls in with `config-file`, and the half cell it used to add is gone. find lays its try-on across Ghostty's whole window, padding included, and installs a picture shaped to that window. In kitty a copy takes the size kitty gives the picture, in iTerm2 it keeps to the middle as iTerm2's own fill does, and WezTerm's preview fits a picture to the window the way WezTerm does. Before, a copy could sit up to about a cell off, or in kitty and iTerm2 at another size or place, and moved when the terminal's own picture took over.
- A built-in palette no longer has to pass every contrast check to ship. The checks are advice for it as for any other palette: `ttheme check` and Browse show its numbers.
- The built-in palettes now come from a marketplace of their own on GitHub, `ttheme-project/marketplace`, so a new or changed palette reaches you without waiting for a ttheme release. It updates on its own once a day, which its row in Browse turns off, and an installed palette keeps its colors until you take its update, `⇡` in Browse, as a palette from any other marketplace does. A first `init` still needs no network: it reads the copy ttheme carries until the first update. Updating moves your palettes, default, pins, tuning and pictures to the new names once, from every marketplace you have, and the `upstream.palette` of a palette in your own local marketplace with them.
- A palette's full name now names the work it is of: `ttheme-project@ttheme/evangelion/ayanami-rei` for the built-in Rei, `alice@pastel/evangelion/ayanami-rei` for the one in alice's marketplace. A palette of no work keeps the short form, `alice@pastel/dusk`. The built-in marketplace is `ttheme-project@ttheme` now, and `ttheme/<palette>` names no palette. One marketplace can hold two characters of the same name from different works. A name typed alone still works where only one palette has it. A marketplace whose `upstream.palette` names a `ttheme/…` palette needs the new name to keep following it.
- The built-in palettes are now all of characters. The eleven of a place, a thing or an idea are gone: `yofukashi`, `nightcity`, `glitch`, `eva-01`, `magi`, `hinamizawa`, `velvet`, `rokkenjima`, `determination`, `valhalla` and `kumori`. The update takes one you installed off your list, and if it was your default, your first other palette takes its place.
- On ttheme.dev, every palette in a list shows as the ttheme mark in its own colors, the same picture as the browser tab, so all three of its signature colors can be seen. Before, the middle of its three dots disappeared into its background. A palette's sixteen ANSI colors sit in two rows, normal over bright. A tab's or a character's marker is a small mark that smiles on the one in use. Each color in the builder and in a palette's Colors carries its contrast check in a notch at its corner, and the builder's color picker moves a handle shaped like a cursor and filled with the color, away from a hollow one where it started. When one of them changes, in the builder or as a demo plays, it turns over in place: a check fades from × to ✓ and a mark or a strip moves to its new colors, where before it was drawn again at once.
- A first `init` ends with a short welcome in the tab it runs in: up to two of the other palettes you installed, picked at random, come in as tab cards (with only one palette, its other mode does), the mark takes the front card's colors, and your default palette's card comes last and spreads out just before the tab wears it, about 2 seconds in all. Any key skips to the end. It plays once, on a first install where the tab takes the default palette, and never under `NO_COLOR`, `NO_MOTION=1` or `REDUCE_MOTION=1`, inside tmux or screen, or in a window narrower than 64 columns or shorter than 12 rows.
- On ttheme.dev, a work's page and a marketplace's pages now live under Browse, beside the lists that lead to them: `/browse/works/<work>`, `/browse/marketplaces/<marketplace>` and `/browse/marketplaces/<marketplace>/<palette>`. The old `/works/…` and `/marketplace/…` addresses no longer open a page, so a bookmark to one needs the new address.

## 1.2.124

- Most of what `init`, `update`, `uninstall` and the other commands print, the help text, the messages in a tab and the lines on the TUI screens, now read the same way: a label and one short sentence, with a comma where a dash used to join two clauses, and one word for each thing. Every terminal tells you what to do after an install in the same words, `Restart Ghostty` or `Reloads its config by itself`, in one label column. What the lines say is unchanged.

## 1.2.123

- Konsole 26.08.3 and later change a tab's palette again. That release stopped taking a color scheme from the shell, so `ttheme use`, `default`, `off`, pins and pictures left the tab as it was; now ttheme switches the tab to the palette's `ttheme:` profile over D-Bus and paints its background, text and cursor. `init` adds one more profile, `ttheme: own`, which `ttheme off` switches to. Konsole reads its profiles only when it starts, so a palette added, a mode switched or a picture changed while it runs gets its ANSI colors and picture once it restarts, and a hover in preview shows only the background, text and cursor. Older Konsole works as before.

## 1.2.122

- `init` and `ttheme wire` list the terminals in the order the site does. The site's description names them in that order too.
- ttheme wires foot 1.26 and later: `init` adds a block that includes your default palette at the end of `foot.ini`, so a new window opens on it, in both of foot's color themes. `ttheme default` and a switch between light and dark reach every open window, and `ttheme off` gives a window that opened on ttheme's palette your own foot colors back. A `foot --server` reads its config once, so its new windows open on the palette it started with and the shell repaints them, until it restarts. Before, foot's tabs changed through the shell only, and new windows opened in foot's own colors.
- On Linux, `auto` follows the desktop's light or dark setting through its portal, which GNOME, KDE and darkman provide, in every terminal: one small process per login listens for the change, and a first `init` starts on `auto` where the portal names light or dark. Before, `auto` was offered only beside a wired Ghostty, kitty, WezTerm or Contour.
- The site lists foot among the terminals, with its logo, which the Credits page credits to Lennard Hofmann under CC BY-SA 4.0.
- Leaving init's or share's palette list, or Browse opened on its own, gives a tab that never had a palette the terminal's own colors back through its resets, and in Terminal.app and Konsole, which ignore those, through the colors they reported. Before, it wrote back the colors the terminal reported everywhere, which in foot turned the cursor and the selection black where its theme sets neither.
- The docs' How to Use ttheme page covers the basics (trying palettes on, tabs and the default, light and dark, pins and pictures), and adding and updating palettes has a page of its own, Marketplaces. The notes on what `init` changes, uninstalling and what to do when something goes wrong left the docs.
- The docs' Terminal Support page is one table of what each terminal shows, a palette and a picture, with a note on each one it shows only in part. The docs leave out how ttheme works inside: what you run, what it does and what a terminal cannot do stay.

## 1.2.121

- `ttheme update` installs a newer ttheme only when the registry holds a build provenance for it, as the daily background install already did, and ttheme no longer tells you to update to a release without one. Before, `ttheme update` installed it, and the notice asked for it every day.
- A tinted picture of a palette installed from a marketplace takes the tint this ttheme draws, not the one of the version that installed the palette.
- ttheme works in Rex: `ttheme use`, pins and the bare `ttheme` change a Rex tab as in any other terminal, the tab follows focus, and its palette stays when Rex switches its own theme or appearance. Rex keeps its theme in its own settings, so a new tab opens in Rex's theme; import a palette's Ghostty theme in Rex to open new tabs on it.
- ttheme works in Orca: `init` gives Orca a plugin whose terminal theme `ttheme` is your default palette and adds it to Orca's development folders, so once you pick `ttheme` in Orca's settings a new tab opens on the default, and `ttheme default` and a switch between light and dark reach every tab. `ttheme use`, pins and the bare `ttheme` change a tab as in any other terminal, the tab follows focus, and a tab using another palette gets it back after Orca changes its theme, though a tab hidden at that moment can show the default palette until its next command. While ttheme is off, Orca keeps the last default until you pick another theme there.
- `init` run in Rex or foot installs without asking for a terminal to wire, since neither keeps its colors in a file ttheme could write. Before, it stopped until you picked another terminal.
- A first `init --yes` in Ghostty, iTerm2, kitty, WezTerm or Contour sets the mode to `auto`, so the palettes follow the system's light or dark appearance, as a first `init` that asks already starts on. Before, it left them in dark mode.
- In a terminal ttheme did not wire, a tab in a pinned folder puts its pin's palette back on once `ttheme on` reaches it, instead of staying in the terminal's own colors until you change folders.

## 1.2.120

- `ttheme update` fetches the base schemes that `palette make` ranks as one archive instead of a thousand separate files, so a slow moment on GitHub's side no longer holds the update up. It also gets all of them now: about a fifth, every one named after Solarized Dark Higher Contrast in alphabetical order, were missing.

## 1.2.119

- Search in Browse and the work notes in `palette` keep names.ttheme.dev's name index in `~/.cache/ttheme/names` and check it once a day, so a search in a newly opened Browse no longer waits for the index's table of contents first: about 20 ms instead of 130 on a fast connection.
## 1.2.118

- Searching for works in Browse and the work notes in `palette` work again: names.ttheme.dev now serves its name index in a new format that 1.2.117 and before cannot read, so they found no works.
- Opening the site's landing page from outside the site wipes its colored field in from the right edge, as a change of palette does.
- The site's landing page draws its character sooner on a slow connection: the picture is AVIF, about 60% of the bytes it was, and a phone that needs a little more than the smaller size gets one between the two instead of the largest.
- The site loads a work's key art at the size it is drawn where the picture's host makes smaller copies (TMDB, IGDB and Bangumi), so the header's menus no longer fetch a full-size picture for each small tile.
- Each docs page on the site has a Markdown copy for AI assistants at its address plus `.md`, such as ttheme.dev/docs/guide/use.md, and ttheme.dev/llms.txt lists them all.
- A paste that reaches a text field's 1,024-character limit no longer cuts an emoji such as a family or a flag in half: the field counts characters as you see them. find's account field takes a paste the same way.

## 1.2.117

- `~/.config/ttheme` now holds only what you chose: your settings, your installed palettes, tunings, pins and own palettes, so it can go into your dotfiles as it is. The command, your pictures and the files made for your shell and terminals move to `~/.local/share/ttheme`, what this Mac remembers to `~/.local/state/ttheme`, and the marketplaces and the list of works to `~/.cache/ttheme`, each under its `XDG_*` variable when you set it. The next `init` moves them and points your shell's line at the new folder. An update from 1.2.116 or before ends with "unreadable after the update" once, though the update went through: the older version looks for itself where it no longer is. Tabs left open from before the move may show an error until they close.
- Trying a picture on in find shows it at once: its preview stands in, drawn as the picture will be, until the picture itself is ready. A picture with no transparency is tried on from the site's smaller copy, which comes in a fraction of the time, and installs from the full file, which find fetches meanwhile.
- Leaving find with esc goes straight back to Preview's picture panel or the palette editor, with no blank screen in between. Before, the screen stayed empty until find had let go of the sites it was still connecting to, up to half a second.
- Without your danbooru user number, find's danbooru tab carries a `!` and asks for it each time you open the tab. `ttheme palette consensus` and `ttheme info` name the missing setting instead of saying to try again in a minute.

## 1.2.116

- ttheme's repository moved to [github.com/ttheme-project/ttheme](https://github.com/ttheme-project/ttheme), next to aninames. Links to the old address still lead there.

## 1.2.115

- ttheme is on npm as `ttheme` now: `npx ttheme@latest init`, and `bunx ttheme@latest init`. A ttheme you have already installed follows to the new name by its own update, and the commands it printed before with `@kecan0406/ttheme` keep working. A fish function written before this still counts as ttheme's own for `init` and `uninstall`.
- Security: ttheme now installs by itself only the release npm calls `latest`, once that one has been out for a day. Before, it took the newest release a day old at or below `latest`, so a release that was withdrawn by moving `latest` back would have installed itself as soon as the fix after it was published, until the fix was a day old.
- `ttheme find` no longer makes a link of a picture's source address with a user part before its host, in the panel's Source row or on the key that opens it. 1.2.114 fixed this for the credits Preview shows and left find's own panel as it was.
- A pinned directory's name is shown without its control characters by `ttheme pin`, `unpin` and Preview, where only `ttheme pins` left them out, and `ttheme pin` refuses a directory whose name holds one: a line break in the name added a pin of its own to the pins file.
- A marketplace whose entry in Browse's search list would be over 1 MB is left out of the list, as one with more than 300 palettes and works is. Before, a few repositories with tens of thousands of characters in a work file could grow the list past what ttheme reads, and search then failed for everyone.

## 1.2.114

- Security: in iTerm2, Warp and Terminal.app, what the terminal answered when asked for its cell or window size went into arithmetic unchecked, so an answer made to hold a command could run it as the bare `ttheme` opened, as `ttheme share` ran or, in Terminal.app, as a shell started. It took something able to put text in the terminal's input at that moment, a paste or a terminal that sends text back. The answers are now read only as numbers. kitty, Konsole, WezTerm and Ghostty were not affected.
- ttheme now installs by itself only a release that has been out for a day and that npm holds a build provenance for, and never one past the release npm calls `latest`. Before, a tab already waiting for an update took whatever was newest at its next daily check, however new. `ttheme update` still installs the newest at once.
- A request find follows to another site's host no longer carries your danbooru user number or zerochan username: they go to their own site only.
- In WezTerm and kitty, text printed in a tab can no longer make the window show a picture from outside ttheme's folders.
- `ttheme palette measure` refuses a scratch folder in the temp folder that is someone else's or a link. On a computer shared with other users, one of them could have used it to have a fetched picture written over a file of yours.
- find no longer makes a link of a source address with a user part before its host, which the screen showed as if it were the host.
- `ttheme info` now says only that `TTHEME_FIND_HIDE_TAGS` and `TTHEME_FIND_HOSTS` are set, never what they hold.

## 1.2.113

- After an update, the first `ttheme` prints `Updated to <version>` and a link to what changed as you quit it, in place of the `alt+u notes` key.

## 1.2.112

- ttheme now updates itself. A day after it first sees a newer release, it installs the newest one in the background and changes nothing you set: settings, palettes, pins and pictures stay as they are. A tab that was already open keeps its version and says once `ttheme 1.2.112 is installed — new tabs run it`; `exec zsh` or a new tab runs the new one. The first `ttheme` after an update shows `alt+u notes`, which opens what changed. `TTHEME_AUTO_UPDATE=off` turns it off, and `ttheme update` still updates at once.
- The command now lives in `~/.config/ttheme/versions/`, one folder per release, with `current` pointing at the one in use.
- An update no longer writes the settings a release adds into `config.zsh`. Such a setting keeps its default until you add it, and the Configuration page lists every one.

## 1.2.111

- find's danbooru tab works again once it has your danbooru user number. Since late October danbooru answers only requests that carry one, and the tab said `danbooru is behind a Cloudflare challenge`. Now a dialog asks for it the first time the tab is refused: it links your profile, takes the number or the profile's address typed or pasted (`⌘V`, or `ctrl+v` with the focus anywhere in it), and searches again once you save. `esc` closes it for the session, and `a` then opens the filters at **Danbooru id** (`TTHEME_FIND_DANBOORU_USER`).
- **Zerochan name** (`TTHEME_FIND_ZEROCHAN_USER`) sends your zerochan username with find's requests there, as zerochan asks. Each site gets only its own, and `ttheme info` shows that one is set, never what it is.

## 1.2.110

- In Preview's editor, a background that could not be saved now says `Could not save the background of` and the palette's name. Before, the bar said `Saved` and the change was gone.
- A palette edited or reset from Preview inside a pinned directory now leaves with the directory: `cd` out puts back what the tab showed before the pin. Before, the pin's palette stayed on.
- In Preview's editor, the wheel no longer moves the rows behind the apply question, any key but `enter` drops an armed `Reset? enter again`, and a button let go outside the window no longer stops rows from lighting under the pointer until the next press.
- In Terminal.app, Preview stays as quick after it comes back from Browse, `ttheme find` or the palette editor as it was before. Before, every palette you moved onto after that started `osascript` again.
- In Ghostty, a shell that started while Ghostty was marked as unable to name its front tab follows the front tab again once the mark runs out or is removed. Before, that shell never did until it was restarted.
- A shell that ends at its prompt, with `ctrl+d`, now turns focus reporting off as it goes. Before, the program it was started from could get `^[[I` and `^[[O` typed into it whenever the window gained or lost focus.
- In iTerm2 under `auto`, a mode switch that was killed midway no longer makes every later appearance report read as part of a switch still running.
- In the site's builder, one drag on the color plane is one step of undo, where letting go right after a move could make two, and `esc` or a pointer the browser takes away ends the drag.
- In the builder, Cancel after starting a blank palette over another blank goes back to the palette you had open, a seed you move is kept like any other change, and a blank you cancel no longer stays in your drafts.
- In the builder, a draft the browser refused to store now says `was not kept in this browser` and your other drafts stay listed. Before, it read as a browser that keeps no drafts and the list went empty.
- The site's header search now opens to say the works did not load when their list fails, and its field folds back when you tab out of it. A header menu also opens on time while the pointer moves between its label and its arrow.
- On a docs page, the contents list follows the page again when you drag the scrollbar after jumping to a heading.
- On a docs page, the contents list marks the right heading after the page jumps a long way at once, as a find in the browser or a click in the scrollbar's track does. Before, it kept the heading it had marked before the jump.
- In the palette editor, `esc` out of a tune puts back the links between a color and its bright one that the tune changed, and `u` takes back a link you switched. Before, the colors went back and the links stayed as the tune left them.
- In the palette editor, a click or the wheel no longer reaches the colors under the Export or Import menu, and a double click on a color no longer answers the Save changes question.
- In the palette editor, with the compare with where you started on while you inspect the sample, `esc` leaves the compare first, as the bar says.
- The palette editor no longer holds your keys for up to a second after it opens in a terminal that does not report its cell size.
- In Browse, a marketplace picked in Search after you left the Add marketplace form no longer leaves the arrow keys moving a panel that is not on screen.
- In Browse, `ctrl+c` on the review of your changes now shows the question it asks, and a name lookup that failed in Search stops showing once you change what you typed.
- In `ttheme find`, `esc` out of the tag field now drops the suggestion you had picked. Before, opening the field again and pressing `enter` searched for it.
- Leaving `ttheme find` right after `enter` on a picture that is still being drawn no longer loses that install: find waits for it as it does for the others.
- In `ttheme find`'s try view, `Preparing…` no longer stays on the foot after its picture is gone, a picture that failed keeps its reason beside `enter try again`, and a tuning you change while a picture first appears is drawn.
- In `ttheme find`, an opaque picture that has a transparent copy folded into it now switches to that copy when you try it. Before, the first try showed nothing.
- In `ttheme find`, switching site tabs during a search no longer leaves a tab whose loader never ends, and no longer drops or skips posts.
- In `ttheme find`, a picture dropped on the window while the settings are open or find is closing is ignored, as a paste is, and clipboard text taken in the try view no longer opens a tag field you cannot see.
- In Warp, `ttheme off` gives your own theme back even when an earlier `off` was cut short or could not write the settings. Before, the theme you had was forgotten and Warp was left on `dark`.
- In Warp, a palette without a picture that this run just made is no longer named in the settings before Warp has had time to read its file.
- A picture that cannot be drawn again, such as one with no original kept, is reported once. Before, every `ttheme update` and every `init` reported it again.
- An `images.json` that does not read is moved away as before, and the one built in its place now has every picture of every palette, with its original and its colors. Before, it kept only the picture each palette showed and could not draw any of them again.
- Setting ttheme up again with a terminal or an agent skill left out now takes ttheme out of that terminal's config, gives it its own default profile back and removes the skill, and the plan lists each step. Before, they stayed wired.
- `ttheme add` on a palette you already have fetches the pictures it lists that could not be fetched before.
- `ttheme on` and `ttheme off` typed when ttheme is already on or off now put the terminal's default profile right, which finishes a switch that was cut short, and removing a marketplace that held your default palette moves the default profile too.
- The list of works is asked for again an hour after a failure, as a marketplace is. Before, a copy that failed to update waited a day, and a list that had never arrived was asked for by every command that checks for updates.
- A drawing left behind by an install or a redraw that was cut short, one no picture names any more, is removed a day later, the next time its palette's pictures are saved. Before, nothing removed it.
- A release check whose helper died is tried again after an hour, not a day.
- `ttheme update` stops when the update leaves a version it did not ask for installed. Before, the old version went on to write its own files over the new one's.
- `ttheme share` finishes a push, or the description and topic on GitHub, that failed the last time, where it used to find nothing to do.
- Cancelling the palette editor puts back the picture that was showing. Before, it could leave another one of the palette's pictures up.
- `ttheme palette make --dry-run` no longer asks to make a marketplace when you have none.
- Uninstalling in WezTerm takes ttheme out of `~/.wezterm.lua` too, and no longer empties a config that held only the starting lines before ttheme.

## 1.2.109

- A preview that ends without cleaning up after itself, its tab closed or its shell killed while it is open, no longer leaves its short-lived files in the terminal's folder for good. The next change ttheme makes now removes Warp's `ttheme-….view-….yaml` themes, with the picture only such a theme named, and Konsole's `ttheme-view.….colorscheme` schemes, once the process that made them is gone and Warp's settings name another theme. Before, only the preview that made one ever removed it.

## 1.2.108

- In Warp, switching from Browse to Preview with `tab` no longer lets the palette you had just moved onto go on a moment after the switch, and Browse takes away the short-lived theme files it made for the palettes it showed. Before, the look still landed after Preview had taken the tab, and every switch after a hover left a `ttheme-….view-….yaml` file in Warp's themes folder.
- The palette list of `ttheme init` and `ttheme share` now puts the tab's look back when its window closes or the process is told to stop while it is open. Before, the look of the palette under the cursor stayed on, and in Warp it stayed as the theme.
- A picture put in again, the same post from `ttheme find` or from an update, keeps the one it replaces until the new one is written and recorded. Before, the old picture's files were deleted first, so an install that failed or was cut short left the palette naming a picture that was gone.
- In `ttheme find`'s try view, a full-size picture stops downloading once you have moved two pictures on from it, and every one stops when you leave the view. The picture shown and the one on each side of it keep coming. Before, each picture you paused on downloaded to its end, so a quick pass over six had six downloads running at once.
- The helper that follows the front tab in Ghostty and in Warp no longer stays in the folder of the tab that started it. Before, it kept that folder in use for as long as the terminal stayed open, which can keep a disk from ejecting.

## 1.2.107

- In Ghostty, a tab that is running a program takes its own picture sooner after you switch to it with a click or with a shortcut that holds ⌃, ⌥ or ⌘: ttheme now looks the moment macOS reports the click or the key. Before, it looked every 50 to 150 ms, and the previous tab's picture stayed up for as long as that took.
- The helper that follows Ghostty's front tab no longer grows in memory. Before, it kept every window list it asked macOS for, for as long as Ghostty stayed open.

## 1.2.106

- A first search in Browse answers sooner: what it ranks by now comes with the names it finds, in one round of requests where it took two or three, and it reads about a third fewer files. Before, it read each work's own record to put a series' works together.

## 1.2.105

- The release line at the right end of the bare `ttheme`'s key bar is now one badge that stays where it is: `v1.2.104` in gray with a spinner while a check runs, green with `✓` when it is the latest, red with `✗` when the check failed, and the new version in yellow with `⇡` beside `alt+u update`. Before, the line changed length with each state and pushed `esc cancel` sideways when a check ended. The bar no longer shows `esc cancel` or `esc clear` there; the key still works.

## 1.2.104

- In the palette editor, a window that became too small to draw it now takes keys for the size it has. Before, the keys still acted on the larger layout it was last drawn in.
- The search hint's `decode` and `glitch` effects now change only as the effect steps. Before, moving the pointer over Browse while the hint played scrambled it again.

## 1.2.103

- In Terminal.app, a picture saved in Preview right after it was tuned could vanish from the tabs showing its palette: the save and a picture still being tried on wrote the same file at once. A save now waits for the picture being drawn, and no other is drawn until the save ends.

## 1.2.102

- `ttheme find` no longer stops on a picture site that goes quiet. Before, one preview that never arrived could leave the grid empty for minutes; now find waits for a site's previews only while they keep coming, and after five quiet seconds shows the pictures it has, ranking the late ones without their colors. A site that sends nothing in that time is named in the foot (`danbooru is slow to send previews`), and find stops waiting on it until one of its previews arrives.
- In `ttheme find`, a picture whose preview could not be fetched now says `No preview` on its tile instead of staying blank, and is fetched once more when its site next sends a picture.
- A picture download that sends nothing for twenty seconds, in `ttheme find` or while `ttheme add` brings a palette's pictures, now ends with `no answer in time` instead of waiting for minutes. In find's try view, `enter` then fetches the picture again.
- In `ttheme find`, a site's failure no longer names the site twice (`danbooru: danbooru is behind a Cloudflare challenge`), and one from yande.re is no longer cut short at the dot in its name.
- In `ttheme find`, the tags, artist links and suggestions borrowed from danbooru no longer hold up the other sites: they are skipped while danbooru asks to slow down or sits behind a Cloudflare challenge, instead of making every site's first page wait.
- In Preview, a key bar too long for the window now gives up its keys the way Browse's and the editor's do: `enter` always stays, and a key that was dropped comes back when the room left can hold it. Before, Preview kept only `? keys` in a narrow window and never brought a key back.

## 1.2.101

- The ttheme-palette skill no longer runs `ttheme check` before it makes a palette: `ttheme palette make` now marks each palette that would write over one of the same name in your marketplace (`replaces`), and the skill asks you then. The skill needs this ttheme, and asks you to update ttheme when it is older; update the skill the way you added it.

## 1.2.99

- Moving quickly between pictures in `ttheme find` is faster: the neighbors drawn ahead no longer hold up the picture you moved to. Browse also stays responsive while a palette's pictures are installed.
- Installing a picture in `ttheme find` no longer holds the screen: the pictures you pick wait in a queue, marked on their tiles and counted in the foot, while you keep browsing and trying others on.
- In `ttheme find`, the tuning panel now stands beside the picture as soon as you try one on, in windows of at least 116 columns, so `t` is gone: `↑` `↓` move from the picture to colors, size, position and opacity, `←` `→` change them, and `enter` installs from any row.
- In `ttheme find`, the panel's list of pictures now reads like Preview's: at most three framed thumbnails around the one you are on, and `,` `.` to choose a picture from any row. A spinner runs around the current picture's frame while it loads, while `x` or `c` draws it again, and in Preview while its colors change.
- In `ttheme find`, ctrl+c with pictures in the queue now waits for them to install, and a second ctrl+c leaves at once.
- In Preview, changing a picture's colors, removing a picture, saving a picture, resetting a palette's colors and changing the mode, blur or sticker edge no longer hold the screen: you can keep moving while ttheme works behind. The colors you pick show as chosen at once.

## 1.2.98

- Seven Chainsaw Man palettes join the built-in ones: Denji, Power, Makima, Hayakawa Aki, Higashiyama Kobeni, Reze and Himeno.

## 1.2.97

- `ttheme help <command>` now links to the command on the docs' new CLI pages, at ttheme.dev/docs/cli/commands, beside Configuration and Environment variables.

## 1.2.96

- In Warp, moving onto a palette with pictures in Preview's list is faster: each picture's thumbnail is now kept beside it in the form Warp is sent, so the shell no longer starts a process for every thumbnail. The update writes it for the pictures you already have.

## 1.2.95

- Preview now shows the panel of the palette under the cursor beside the list, its pictures, colors and Apply, so you can see and change them while you look: `→` or a click moves into it. `tab` shows the sample full screen instead, where `↑` `↓` move between palettes and `⇧←` `⇧→` switch the scene. The panel needs 86 columns; a narrower window lists the palettes alone, and `→` still opens the panel full screen. In `ttheme pin`, your pins are a `tab` away too.

## 1.2.94

- What a click would act on now lights up under the pointer in Preview, Browse, the palette editor and the picture search, down to the search's pictures and the tabs and text of the editor's mock terminal, and a press shows on the thing pressed until you let go. The sample's tabs in Preview and the key beside the bare `ttheme`'s tabs now take a click too. In terminals that allow it the pointer turns into a hand there. A key puts the highlight out until the pointer moves again, and `TTHEME_MOUSE=off` turns it off with the rest of the mouse; over ssh only the press shows.

## 1.2.93

- With the mode on `auto`, a tab that heard the system's appearance just as the palettes changed could keep a shell using a whole CPU core, even after the tab closed, and no tab followed the appearance while that tab stayed open. Background jobs no longer touch the terminal.

## 1.2.92

- A Help box keeps the keys no bar names on screen in Preview, Browse and the picture preview, and in the edit panel and the palette editor where the window is tall enough; the picture search names its own on the line above the key bar. Preview showed its keys only until the first key press, and the others only behind `?`, which still lists every key. `TTHEME_HELP_BOX=off`, or **Help** in `alt+c`, turns them off.
- Preview's sample, settings and pin choices now sit in boxes as tall as what they hold, as the edit panel's do.
- `?` in Preview's settings lists the keys of the settings; it listed the keys of the palette list.
- `a` in the picture search opens the advanced filters, as its help and tips say; it did nothing.

## 1.2.91

- A background picture that stands on its own now gets a white edge like a sticker, with hair and other thin ends drawn finer, and at the full size a top, right or bottom side the picture itself cuts off runs off the window instead of showing a straight edge. Your pictures are drawn again once. `TTHEME_BG_STICKER=off`, or **Sticker** in `alt+c`, leaves the edge as it was cut.
- On a light palette a new picture in its own colors opens as faint as its darkest colors need; it used to open fully opaque and cover the text.

## 1.2.90

- A new tab starts a little sooner: it reads only what a tab needs, and the rest waits until a `ttheme` command or a completion asks for it.
- The first tab after a change to your palettes no longer pauses to compile ttheme's shell files: `init`, `ttheme update` and every change compile them as they write them.

## 1.2.89

- ttheme keeps nothing in `~/.cache/ttheme` any more: no drawings of your pictures, no copies of booru posts, of the marketplace list or of name lookups. You can delete the folder, which can hold hundreds of megabytes.
- Switching between dark and light no longer draws tinted pictures again: each one keeps its drawing for the other mode beside it.
- Browse's marketplace search and its name lookups ask the network every time, so while offline they say they cannot reach it instead of showing an older list.
- `ttheme palette make` keeps its base schemes in `~/.config/ttheme/schemes.json`, fetched the first time it needs them and again by `ttheme update`.

## 1.2.88

- The list of works and characters now comes from names.ttheme.dev when you install and update, instead of inside the package, so a work added to it reaches you without a new ttheme. Until it has loaded, or with `TTHEME_NAME_LOOKUP=off`, palettes are listed without their works.
- A request for a character from Browse's search now opens in aninames, where works and characters are added, and there is no more request for a palette: `Make one` is how you get one.
- Key hints on a Mac now read `⌥ + u` and `⌃ + r`, where they read `⌥U` and `⌃R`.
- Keys that do the same thing are apart by a slash, as in `? / esc`, in the key bars and in Help.
- Outside a Mac, the Shift keys read `shift+tab`, `shift+enter` and `shift+←→`, where they read `⇧tab`, `⇧enter` and `⇧←→`.
- Clicking `erase` in find's bar now erases.
- `ttheme pin` opens its side panel on a new Pins tab, showing every pin and which one covers this folder, and the step that asks how far a pin reaches now shows every pin too, ssh hosts included.
- Facts on one line now stand two spaces apart on every screen and message, without the middle dot that used to sit between them.
- iTerm2, Konsole and Terminal.app profiles are now named `ttheme: <palette>`, and Warp themes `<palette>, dark`.

## 1.2.87

- The cursor of every built-in palette now reads at 4.5:1 or better on its background, so the letter under a block cursor is easier to read. 98 of the 298 light and dark shades move a little in brightness; their hue stays.
- A palette you make holds its cursor to the same 4.5:1: `ttheme palette make` keeps it there, and the palette editor shows the check on the cursor's row.
- On a network that needs a proxy, the `ttheme` command now sends its requests through `HTTPS_PROXY` and `HTTP_PROXY`, with Node.js 22.21 or newer; every command that uses the network failed there before.
- `ttheme init` and `ttheme uninstall` typed in a shell now name the `npx` command that does them, instead of calling the command unknown.
- `ttheme use` with its output in a pipe or a file now says `ttheme use: needs a terminal`, where it wrote its color codes there.
- Cancelling `init`, `uninstall`, `share`, `edit` or `new` now exits 2, as nothing changed, where they exited 1 or 0, so a script can tell a cancel from a failure.
- `ctrl+z` at one of ttheme's questions no longer leaves the cursor hidden, and `fg` asks the question again, where it ended the command.
- In a narrow window, Browse's questions shorten to `Apply 5?` and `Remove alice@pastel?`, so their `y` and `n` answers stay on the bar.
- `ç` and `©` typed in Preview's filter are now typed once it holds text, where they opened the settings and the group menu as `alt+c` and `alt+g` do on a Mac; with an empty filter they still open them.

## 1.2.86

- In Windows Terminal, `ttheme light`, `ttheme dark` and `ttheme auto` typed in a tab with a palette no longer drop that tab to the default palette.
- `ttheme add` says "1 palette installed" rather than "1 palettes installed".
- The builder's `Slot` tab reads `Color`.
- In Contour, a tab keeps its palette when the system turns dark or light while `ttheme dark` or `ttheme light` is set, where it used to drop to the terminal's own colors until the next command.
- A tag with a quote or a `$` in find's Hide tags no longer breaks config.zsh or runs as a command when a shell starts.
- A marketplace of more than 300 palettes and works no longer shows in Browse's search or on the site, and is still added by its name.
- Search marketplace finds a palette of a marketplace you have not added by its whole name, `bob@neon/glow`.
- Over ssh, enter on Request a palette or Make one in Browse shows the address to open, where it did nothing.
- An update no longer turns a palette into its other mode when you and its upstream each changed its background or foreground; `ttheme edit` picks between them.
- `ttheme update` and `ttheme edit` no longer lose or garble colors in a palette you wrote by hand with single quotes, indented keys or comments in its ANSI list.
- A broken link or an odd file in your marketplace's `sets/` folder no longer stops every command; ttheme skips it and `ttheme marketplace check` names it.
- `ttheme edit` and `ttheme add` no longer break the other palettes in a set you wrote by hand; they say so when they cannot change it in place.
- A damaged PNG now fails with a plain message, and a PNG built to swell in memory is refused.
- A session of find that meets many damaged JPEGs no longer stops showing pictures.
- `ttheme palette make` no longer crashes on an anchors file that names every accent color.
- A marketplace description or a find setting holding `$&` or `$'` goes in as you typed it.
- `ttheme init` and `uninstall` no longer take out lines of your config when one of them happens to mention `# ttheme begin`.
- `ttheme share` says when your tuning has turned a palette into its other mode, instead of printing a link nobody can add.
- Changing what find hides no longer overwrites your hidden tags in a config.zsh that has no line for it.
- An empty `XDG_CONFIG_HOME`, `XDG_STATE_HOME`, `XDG_CACHE_HOME` or `XDG_DATA_HOME` now means the default folder, instead of the folder you ran ttheme in.
- `ttheme share` refuses a link too large to open again and points to a marketplace, instead of printing one that fails for whoever opens it.
- `ttheme palette make` no longer overwrites a work file that has a typo in it; it says which file to fix.
- In Warp, a command that rewrites ttheme's files, `ttheme add` for one, no longer takes away a palette you put on with `ttheme use` while ttheme is off.
- `ttheme palette` works from the shell command; before, it did nothing unless run through its file.
- A mistyped command, option or action now exits 3 from the shell command as from the CLI, and `ttheme help <unknown>` says so instead of printing the general help.
- A verb's `--json` output piped into something that stops reading no longer ends in a stack trace.
- Network failures say what went wrong, such as a name that did not resolve or no answer in time.
- `ttheme update` exits non-zero when it could not reach a marketplace or check for a release.
- A paste or a terminal answer that is cut short no longer locks up Browse, the palette editor or find.
- Resizing the window while holding a key no longer garbles preview until the key is let go.
- Moving the mouse a little while clicking in preview no longer closes it and leaves stray text at the prompt.
- Browse's search says the marketplace index is not JSON when a portal or a proxy answers in its place.
- find says its search failed, in red, when no site could be reached, rather than that there are no posts.
- Browse's search stops looking up names when the server gives no answer in 20 seconds.
- Pasting a long text into preview no longer freezes it.
- Pasting a very long text into Browse no longer slows every key after it.
- Alt+enter no longer closes Browse, the palette editor or find.
- Preview's list says how many rows are above and below the window.

## 1.2.85

- A marketplace palette whose `subject` names a built-in character by an old id, `vocaloid/miku` for one, fails `ttheme marketplace check` until it names the new id, `vocaloid/hatsune-miku`; it still installs and shows.
- `ttheme use` and every other shell command take a palette or path with `-h` in its name, such as `akemi-homura`, instead of printing their usage

## 1.2.84

- Every built-in palette whose character has a danbooru tag now goes by the character's full name: `bocchi` is `gotoh-hitori`, `gojo` is `gojo-satoru`, `joker` is `amamiya-ren`. A palette you installed under the old name stays installed under it but no longer updates; add the new name to follow it, and pin or tune it again there.
- Search marketplace finds works by their titles and palettes by their whole names. It no longer finds a work by the name of a character in it; look for the work, then the character on the site's page for that work.

## 1.2.83

- The ttheme-palette agent skill is about 30% shorter with the same steps, so an agent following it spends less of its context.

## 1.2.82

- Search marketplace in Browse answers a character's name sooner: it no longer looks up the works of a character ttheme already knows, and a file names.ttheme.dev fails to send is asked for again on its own instead of the whole search starting over.

## 1.2.81

- Search marketplace in Browse finds a work or a character typed in any language you know it by, such as 치이카와 or ぼざろ, and lists the work with every marketplace that has palettes of it. It asks names.ttheme.dev once you stop typing; `TTHEME_NAME_LOOKUP=off` keeps it to the text alone. When no marketplace has it yet, Request a palette opens the request form on GitHub with the name filled in.
- A Preview filter that finds nothing offers ⌕ Search marketplace for it, and `enter` or a click takes the filter to Browse.

## 1.2.80

- ttheme installs with Bun too: `bunx @kecan0406/ttheme@latest init`. `init` remembers whether npx or bunx ran it, and `ttheme update` checks for and installs a new release the same way, so a Bun setup needs no npm. ttheme still runs on Node.js 22 or newer.
- `init` stops when it finds no Node.js 22 or newer on PATH, where under bunx alone it used to finish an install whose `ttheme` command then failed in every tab.

## 1.2.79

- An ssh pin takes in Ghostty under the alias Ghostty 1.4 suggests, `alias ssh='ghostty +ssh --'`, and when you run `ghostty +ssh` yourself.
- After `reset` in Ghostty 1.4 or Alacritty, which put back only the default palette's 16 ANSI colors, a tab shows its own palette again at the next prompt.

## 1.2.78

- The ttheme-palette skill is skill format 3: an older copy, which may still take the first anchor for the color a palette leans toward, asks to be updated before it starts. The skill also says where a color no ANSI role holds, such as an orange between red and yellow, goes.

## 1.2.77

- Palettes no longer carry a `signature`: every palette is measured, fixed and turned into its other mode by the same rules. ttheme ignores a `signature` line a marketplace's file still holds, and `ttheme marketplace check` warns about it.
- An ANSI color a palette's signature let off its role keeps the role now: 61 colors in 42 built-in palettes moved, so red, green and yellow read as red, green and yellow again, and every built-in palette's other mode was made again.
- A palette's other mode tints its background and grays with the cursor's hue, keeps the foreground's own hue and shows the selection at one tone, the same for every palette.
- The palette editor drops `*` and the ✦ mark, and the builder its signature picks.
- `ttheme palette make` takes any number of anchors, `cursor` always among them.
- Share codes start with `tt8:`, and a `tt7:` link no longer opens.
