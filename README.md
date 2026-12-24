<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://index.ttheme.dev/readme/banner-light.png">
    <img src="https://index.ttheme.dev/readme/banner-dark.png" alt="ttheme" width="640">
  </picture>
</h1>

<p align="center"><em>Your favorite anime and game characters' colors in your terminal, one tab at a time.</em></p>

<p align="center">
  <a href="https://www.npmjs.com/package/ttheme"><img src="https://img.shields.io/npm/v/ttheme?style=flat-square&labelColor=2f3837&color=008079" alt="npm version"></a>
  <a href="https://github.com/ttheme-project/ttheme/releases"><img src="https://img.shields.io/npm/v/ttheme/canary?style=flat-square&label=canary&labelColor=2f3837&color=008079" alt="npm canary version"></a>
  <a href="https://github.com/ttheme-project/ttheme/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ttheme-project/ttheme/ci.yml?branch=main&style=flat-square&label=ci&labelColor=2f3837" alt="CI status"></a>
  <a href="https://ttheme.dev/"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fnpm%2Fttheme%2Fdist%2Fbuiltin.json&query=%24.palettes.length&label=palettes&style=flat-square&labelColor=2f3837&color=008079" alt="built-in palettes"></a>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/ttheme?style=flat-square&labelColor=2f3837&color=008079" alt="MIT license"></a>
  <a href="https://index.githits.dev/repositories/github.com/ttheme-project/ttheme/"><img src="https://index.githits.dev/badge/repositories/github.com/ttheme-project/ttheme/index-status.svg" alt="GitHits index status"></a>
</p>

<p align="center">
  <a href="https://ttheme.dev/"><picture><source media="(prefers-color-scheme: light)" srcset="https://index.ttheme.dev/readme/link-site-light.png"><img src="https://index.ttheme.dev/readme/link-site-dark.png" height="42" alt="ttheme.dev"></picture></a><a
  href="https://discord.gg/CAkvsW26TF"><picture><source media="(prefers-color-scheme: light)" srcset="https://index.ttheme.dev/readme/link-discord-light.png"><img src="https://index.ttheme.dev/readme/link-discord-dark.png" height="42" alt="Discord"></picture></a><a
  href="https://x.com/tthemedev"><picture><source media="(prefers-color-scheme: light)" srcset="https://index.ttheme.dev/readme/link-x-light.png"><img src="https://index.ttheme.dev/readme/link-x-dark.png" height="42" alt="X (Twitter)"></picture></a>
</p>

<p align="center">
  <img src="docs/demo.gif" alt="ttheme: typing nichi filters to the Nichijou palettes, the tab shows each one as the cursor lands on it, then ayanami-rei is picked and kept" width="860">
</p>

ttheme gives your terminal the colors of a character you love. Every tab can
show its own palette, and every palette shows how it does on the contrast checks,
so you can see how easy its text is to read.

## Get Started

```sh
npx ttheme@latest init
```

With Bun, `bunx ttheme@latest init` does the same, and `ttheme update`
then updates through bunx. `init` asks which terminals to wire and which palettes
to install, shows every file it will change, and writes nothing until you
confirm. ttheme requires Node.js `>=22` and zsh, which macOS ships, with bunx
too. From bash or fish, `ttheme` works too.

Open a new terminal to start using ttheme! Then try palettes on:

```sh
ttheme     # the tab shows each palette the cursor lands on; enter keeps one
```

Is your favorite not there yet? Drop a picture of them on
[ttheme.dev/builder](https://ttheme.dev/builder), and it makes a palette of its
colors.

ttheme adds one block to each config it wires and sets colors only.
`npx ttheme@latest uninstall` takes it all back out
([what changed](https://ttheme.dev/docs/cli/configuration#files)).

## What You Can Do

| To | Run |
|---|---|
| Try palettes on and keep one | `ttheme` |
| Use a palette in this tab | `ttheme use hatsune-miku` |
| Set the palette new tabs open with | `ttheme default hatsune-miku` |
| Give a folder or ssh host its own palette | `ttheme pin` |
| Show every palette in light, dark or your system's mode | `ttheme light`, `dark`, `system` |
| Make a palette, or tune one | `ttheme new dusk`, `ttheme edit hatsune-miku` |
| Share a palette as a link | `ttheme share dusk` |
| Give the terminal its own colors back, then ttheme's again | `ttheme off`, `on` |

`ttheme help` lists the everyday commands and `ttheme help all` every one.

## Docs

- [Get Started](https://ttheme.dev/docs/guide/quickstart): install, load the
  command and pick a palette.
- [How to Use ttheme](https://ttheme.dev/docs/guide/use): tabs, pins, light and dark
  and pictures.
- [Marketplaces](https://ttheme.dev/docs/guide/marketplaces): add palettes from
  anyone and keep them up to date.
- [Make a Palette](https://ttheme.dev/docs/guide/make): from a picture or in the
  editor, the contrast checks every built-in palette passes, share links and
  publishing a marketplace.
- [Terminal Support](https://ttheme.dev/docs/reference/terminals): Ghostty,
  iTerm2, kitty, Alacritty, WezTerm, Windows Terminal, Warp, Konsole,
  Terminal.app, Rio, Contour, Rex, Orca, Tecolot and foot, and what each can
  show.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) says what to settle before a pull request and
how to send one. The built-in palettes take pull requests in
[ttheme-project/marketplace](https://github.com/ttheme-project/marketplace), and
the docs are Markdown in [`docs/`](docs).

## Credits

The built-in palettes' ANSI ramps started from
[mbadolato/iTerm2-Color-Schemes](https://github.com/mbadolato/iTerm2-Color-Schemes)
(MIT), whose notice keeps each scheme's copyright with its own author. One
palette starts from a theme of its own: `hatsune-miku` from
[vauxe/hatsune-miku-theme](https://github.com/vauxe/hatsune-miku-theme) (MIT).
Only a base scheme's hues survive, turned toward the palette's own, so no scheme
is reproduced here.

JPEG pictures are decoded by [mozjpeg](https://github.com/mozilla/mozjpeg),
compiled to WebAssembly and packaged as
[@jsquash/jpeg](https://github.com/jamsinclair/jSquash) (Apache-2.0), which the
npm package carries inside `bin/ttheme.js`. This software is based in part on
the work of the Independent JPEG Group.

Palettes are inspired by characters from the works they name. This project is
unaffiliated with and unendorsed by their rights holders, and shares only color
values: no character art, audio or trademarked asset.

Every background picture belongs to the artist who drew it, and ttheme never
passes one on. A palette names a booru post, and your machine fetches it from
that booru when you pick it in `find`, or install or update a palette that lists
it. `find` names who drew each post and links their own pages, and `y` in the
panel copies a line that credits the artist, for when you show one off.

<p align="center">
  <a href="https://github.com/jbrooksuk"><img src="https://github.com/jbrooksuk.png?size=80" width="40" height="40" alt="James Brooks"></a><br>
  <a href="https://github.com/jbrooksuk"><img src="https://img.shields.io/badge/npm_name_from-James_Brooks-181717?style=flat-square&logo=github" alt="npm name from James Brooks"></a>
</p>

<p align="center"><sub>The <code>ttheme</code> name on npm was handed over by <a href="https://github.com/jbrooksuk">James Brooks</a>. Thank you.</sub></p>

## License

[MIT](LICENSE)
