# Marketplaces

Palettes come from marketplaces: the built-in one, and any GitHub repository
someone publishes. Add them from Browse or with one command, and keep them up
to date.

## What a Marketplace Is

The built-in marketplace, `ttheme-project@ttheme` on GitHub at
`ttheme-project/marketplace`, is there from your first `init`, which reads the
copy ttheme carries and needs no network. Anyone can publish another from a
GitHub repository. A palette is someone's take on a character, or on a whole
work, in colors, and Preview and Browse shelve every palette under its work,
whichever marketplace it comes from. A palette of no work is an original, on a
shelf per marketplace. `alt+g` in Preview groups the list by work or by
marketplace and sorts a work's characters by name (`abc`) or by cast.

Every palette has a full name: its marketplace, the work it is of, then its
own name. `ttheme-project@ttheme/evangelion/ayanami-rei` is the built-in
ayanami-rei, `alice@pastel/evangelion/ayanami-rei` the one in alice's `pastel`
marketplace, and a palette of no work leaves the work out, as
`alice@pastel/dusk`. A name typed alone works when only one palette has it,
and `tab` completes full names.

A palette is colors in a TOML file, never code. Nobody reviews a marketplace,
and no palette has to pass the contrast checks, a built-in one included, so
Browse shows every palette's numbers for you to judge. To publish your own, see
[Make a Palette](make.md#publish-a-marketplace).

## Add Palettes

`ttheme`, then `shift+tab`, opens Browse: a card for each marketplace you added,
beside the palettes of the one under the cursor, by work.

- Typing filters every marketplace at once.
- `space` marks a palette, a work or a whole marketplace to install; marking
  one you have removes it.
- `enter` reviews everything you marked, and `enter` again applies it. Nothing
  is written before that.

```sh
ttheme add gojo-satoru geto-suguru          # install palettes by name
ttheme add alice@pastel/dusk                # by full name, from any listed marketplace
ttheme add tt8:…                            # a share link or its code
ttheme marketplace add alice/ttheme-pastel  # a GitHub repository; #v1 pins a tag, branch or commit
ttheme marketplace add ./my-marketplace     # a folder, always up to date
ttheme marketplace remove alice@pastel      # installed palettes keep working
```

A full name from a marketplace you have not added installs too: ttheme finds
that marketplace in the index at index.ttheme.dev and takes the one palette,
without adding the marketplace.

## Find a Marketplace

In Browse, `+ Add marketplace` takes the same sources, and
`⌕ Search marketplace` lists every public marketplace on GitHub. Type a work's
title there, in any language you know it by, or a palette's whole name, and it
lists the works it means, each with the marketplaces that have palettes of it.
Once you stop typing, it asks names.ttheme.dev what the title means;
`TTHEME_NAME_LOOKUP=off` stops that. The same setting stops `init` and `update`
reading the list of works from there, and palettes are then listed without
their works.

Every character has a place on its work's page at ttheme.dev. When no
marketplace has a palette of one yet, `Request a character` opens a request on
GitHub. In Preview, a filter that finds nothing offers the same search, and
`enter` takes you there. [ttheme.dev/browse](https://ttheme.dev/browse)
searches the same way.

## Update

```sh
ttheme update                           # ttheme itself
ttheme marketplace update               # every marketplace and the list of works
ttheme marketplace update alice@pastel  # one marketplace
```

ttheme updates itself in the background, a day after a release comes out. An
update replaces the command and nothing you set: your settings, palettes, pins,
presets and pictures stay as they are. A tab that is already open keeps its
version. Open a new terminal to start using ttheme!

`ttheme update` does the same at once, without the day's wait, and
`ttheme marketplace update` fetches the marketplaces and the list of works
again.

The built-in marketplace updates on its own once a day, like any marketplace
you turned that on for, and its row in Browse turns it off. An installed
palette keeps the colors it was installed with until you take its update:
`ttheme marketplace update` names the palettes that have one, and Browse marks
them `⇡`, where `ctrl+r` stages one for `enter` to apply. Your tuning stays on
top. `TTHEME_AUTO_UPDATE=off` in `ttheme config` turns the background updates
off.
