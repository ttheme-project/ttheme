# src/store

What ttheme keeps on disk, and what it fetches into it.

- Read palettes through `available` and `readAvailable` (`available.ts`), never the bare bundle. An installed marketplace palette is pinned and a built-in one follows the release; `gate` and `backdrop` are measured again, never taken from a kept copy.
- The mode a palette is worn in is projected once, by `inMode` (`src/core/manifest.ts`), so every reader sees one set.
- A tuning is a per-slot override in `tone.json`, written only by `runTone` (`src/cli/craft.ts`), so it can always go back to what the marketplace gave.
- A file another ttheme wrote (a fetched marketplace's, a share code's) is read with `foreign: true`, which drops what it does not know; the built-in marketplace and local marketplaces refuse it as a typo.
- After `init`, `sync` rewrites only the files ttheme owns, and `default`, `on` and `off` never edit a user's config again. A key the user sets stays theirs (`userSets`, `wiring.ts`).
- The shells' lines name the layer through `${XDG_DATA_HOME:-$HOME/.local/share}` (`LAYER`), never the `HOME` that `init` ran under.
