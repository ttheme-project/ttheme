---
name: builtin-palettes
description: Add or change the built-in palettes in ttheme-project/marketplace from a ttheme checkout, with the steps of the ttheme-palette skill and what the built-in marketplace changes in them. Use inside the ttheme repository when making, changing or measuring again a built-in palette.
metadata:
  internal: true
---

# The built-in palettes

The built-in palettes live in their own repository, ttheme-project/marketplace. Clone it beside the ttheme checkout (`gh repo clone ttheme-project/marketplace ../marketplace`) and make them with the steps in `skills/ttheme-palette/SKILL.md`, run from the ttheme checkout, with these changes:

- Step 0: run the CLI from the ttheme checkout, `bun src/bin.ts palette measure`, `consensus` and `make --in ../marketplace`, never an installed ttheme.
- Step 3: decide the picture yourself, as every other step, and report to the owner afterwards as step 8 says. Where the picture is lit, small or not from an official page, find a second official one and measure the same part in both: ship the color only where their hues agree within about 10 degrees, and take the flatter picture's where the lit one is off. Where no official picture shows a character plainly, fan art as good as official art may stand in for the colors: well rated, evenly lit, drawn in the official design, never an AI picture, its post number and artist named in the commit. Only its colors are taken, and it is never shown on the site. A character with neither waits: add it to the marketplace's issue "Characters waiting for an official design" with what was looked at.
- Step 7: name the work with `--work <work>`; `--work-name` and `--work-native` are refused for the built-in marketplace. The list ttheme reads (`names.ttheme.dev/authority.json`) holds what people wrote in aninames' authority and every other lead of those works, so a lead needs no record. A work it lacks is not refused: `make` writes the palette, and its shelf shows the work's id until the authority holds it. A character it lacks has no tag for find to search. Nothing is written to aninames from here; a record (`authority/works/<work>.toml`) comes through an aninames issue, for such a work or character, or for a tag another image site spells otherwise. `make` notes a work or a character that neither the authority nor aninames' index holds: read the notes for a misspelled id before writing. A `replaces` on a shipped palette is expected when you change that palette.

## The work and its cast

A work and its cast exist wherever aninames' index holds them, not only in the authority. `bun tools/palette/cast.ts <work-slug>` lists its works and its cast with their danbooru tags and which are leads (`*`): take the work's slug and each character's id from it (the tag without a qualifier, hyphens for underscores). When danbooru turns requests away, the index's tags stand, as step 2 says.

## Checking a batch

- For more than about ten, measure all at once: cluster each picture's pixels into some 16 flats, draw them numbered beside the picture, pick the parts by eye, and `make` one anchors file per work.
- Look at each palette beside its picture, in both modes.
- Green and yellow are the pair that comes out alike: where ansi2 and ansi3 read as one color, move a yellow anchor from `ansi3` to `ansi11` or drop it.

## What the build refuses

The build that ships ttheme (`TTHEME_BUILD_OFFICIAL=fetch mise run build`, `loadBuiltin` in `src/cli/build.ts`) refuses a built-in palette that breaks one of these, naming the palette and the rule:

- Its slug is not the id aninames' authority gives its character.
- It is not a `[[palette]]` table in its work's set, `sets/<work>.toml`.
- Another palette of its work has its slug.
- It lacks its other mode (`[palette.colors.light]` for a dark palette, `[palette.colors.dark]` for a light one), which `make --in ../marketplace` writes.

## Keeping the shipped palettes in step with src/core

- When the mirror (`src/core/mirror.ts`) changes, write every other mode again: `bun tools/palette/light.ts --write ../marketplace/sets/*.toml`.
- When `ttheme check` finds a role unsettled in a shipped palette's ANSI colors: `bun tools/palette/ansi-roles.ts --write ../marketplace/sets/<work>.toml [...]`, which writes its other mode again too.

## Finishing

Finish with a pull request to ttheme-project/marketplace. A single palette is a pull request of its own; a batch, or what a change in `src/core` writes again across the sets, is one pull request with a commit for each work. Once merged it reaches everyone with the marketplace's daily update.
