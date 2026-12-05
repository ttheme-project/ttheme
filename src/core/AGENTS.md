# src/core

The pure model, which the site's browser code imports too.

- Where a name becomes a file it goes through `stem`; `STEM_RULES` is the one rule, rendered into Python, Lua and zsh by `src/terminals/emit/stem.ts`.
- A new contrast rule goes on the end of `GATE_RULES`; a rule that does not apply to a palette measures `NaN`, which every reader skips.
- Count a palette's misses with `missedRules`, from the colors, unrounded. Never read an entry's stored `gate`, which an older copy holds with fewer rules; `measure`'s rounded values are only shown.
- A palette's other mode is the mirror (`mirror.ts`, the one implementation), the same whether a set keeps it or the runtime makes it.
- Every rule reads a palette's colors alone: no key of a palette changes how the gate, `fixGate` or the mirror treat it.
- A change to a share code's layout goes under another prefix, and an older prefix is refused, never read. The site's builder packs with `CompressionStream` and WebCrypto, never brotli, which browsers lack there.
