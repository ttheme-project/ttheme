# Marketplaces

Add palettes other fans made, from the built-in marketplace or anyone's, and
keep them up to date.

## What a Marketplace Is

The built-in marketplace, `ttheme-project@ttheme`, is there from your first
`init`. Every palette has a full name, its marketplace, work and own name, as
in `ttheme-project@ttheme/evangelion/ayanami-rei`; a name typed alone works
when only one palette has it.

A palette is colors in a TOML file, never code. To publish your own, see
[Make a Palette](make.md#publish-a-marketplace).

## Add Palettes

`ttheme`, then `shift+tab`, opens Browse. `space` marks palettes to install,
and `enter` applies them.

```sh
ttheme add gojo-satoru geto-suguru          # install palettes by name
ttheme add alice@pastel/dusk                # by full name, from any listed marketplace
ttheme add tt8:…                            # a share link or its code
ttheme marketplace add alice/ttheme-pastel  # a GitHub repository; #v1 pins a tag, branch or commit
ttheme marketplace add ./my-marketplace     # a folder, always up to date
ttheme marketplace remove alice@pastel      # installed palettes keep working
```

A full name from a marketplace you have not added installs too, without
adding the marketplace.

## Find a Marketplace

`⌕ Search marketplace` in Browse lists every public marketplace on GitHub.
Type a work's title in any language to find the marketplaces that have it. A
game or a song inside a series finds the series: `동방홍마향` finds Touhou
Project.

## Update

```sh
ttheme update                           # ttheme itself
ttheme marketplace update               # every marketplace and the list of works
ttheme marketplace update alice@pastel  # one marketplace
```

ttheme and the built-in marketplace update themselves in the background, and
your settings, palettes, pins and pictures stay as they are. Browse marks a
palette with an update `⇡`.
