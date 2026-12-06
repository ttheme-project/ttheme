# Marketplaces

Add palettes from the built-in marketplace or anyone's, and keep them up to date.

## What a Marketplace Is

Palettes come from marketplaces. The built-in one ships with ttheme, and anyone
can publish another from a GitHub repository. A palette is someone's take on a
character, or on a whole work, in colors; Preview and Browse show every palette
under its work, whichever marketplace it comes from. A palette of no work is an
original, on a shelf per marketplace. `alt+g` in Preview groups the list by work
or by marketplace and sorts a work's characters by name (`abc`) or by cast.

Every palette has a full name: `ttheme/ayanami-rei` for a built-in one,
`alice@pastel/ayanami-rei` for the ayanami-rei in alice's `pastel` marketplace.
A name typed alone works when only one palette has it, and `tab` completes full
names.

A palette is colors in a TOML file, never code. Nobody reviews a marketplace, and
only the built-in palettes must pass every contrast check before they ship;
Browse shows the numbers of the rest. To make your own, see
[Make a Palette](make.md#publish-a-marketplace).

## Add Palettes

`ttheme`, then `shift+tab`, opens Browse: a card per marketplace you added and
the palettes of the one under the cursor, by work.

- Typing filters every marketplace at once.
- `space` marks a palette, a work or a whole marketplace to install; marking one
  you have removes it.
- `enter` reviews everything you marked, and `enter` again applies it. Nothing is
  written before that.

```sh
ttheme add gojo-satoru geto-suguru          # install palettes by name
ttheme add alice@pastel/dusk                # a palette from another marketplace
ttheme add tt8:…                            # a share link or its code
ttheme marketplace add alice/ttheme-pastel  # a GitHub repository; #v1 pins a tag, branch or commit
ttheme marketplace add ./my-marketplace     # a folder, always up to date
ttheme marketplace remove alice@pastel      # installed palettes keep working
```

## Find a Marketplace

In Browse, `+ Add marketplace` takes the same sources, and `⌕ Search marketplace`
lists every public marketplace on GitHub. Type a work's title there, in any
language you know it by, or a palette's whole name, and it lists the works it
means, each with the marketplaces that have palettes of it. Once you stop typing
it asks names.ttheme.dev what the title means, which `TTHEME_NAME_LOOKUP=off`
stops. The same setting stops `init` and `update` reading the list of works from
there, and palettes are then listed without their works.

A character is found on its work's page at ttheme.dev. When no marketplace has
one yet, `Request a character` opens a request on GitHub. In Preview, a filter
that finds nothing offers the same search, and `enter` takes it there.
[ttheme.dev/browse](https://ttheme.dev/browse) searches the same way.

## Update

```sh
ttheme update                  # ttheme itself, then every marketplace
ttheme update alice@pastel     # ttheme itself, then one marketplace
```

ttheme updates itself. Once a day it asks for the newest release, and it
installs that one once it has been out for a day and the registry holds a
build provenance for it, in the background, through npx or bunx, whichever ran
`init`. It never installs an older release in the meantime. An update replaces
the command and nothing you set: your settings, palettes, pins and pictures stay
as they are. A tab that is already open keeps the version it started with and
says once that a newer one is installed; `exec zsh` or a new tab runs it, and
`ttheme` in that tab asks for the same until then. The first `ttheme` after an
update prints a link to its release notes as you quit it.

`ttheme update` does the same at once, without the day's wait but never without
the build provenance, then fetches the other marketplaces again.

The built-in palettes change with a new ttheme release. An installed palette
keeps the colors it was installed with until you take its update: `ttheme update`
names the palettes that have one, and Browse marks them `⇡`, where `ctrl+r`
stages one for `enter` to apply. Your tuning stays on top.
`TTHEME_AUTO_UPDATE=off` in `ttheme config` stops the daily release check, the
background install and the refetch of a marketplace you switched to update on its
own.
