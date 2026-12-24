# Vendored anti-slop

Source: [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop) at commit
`13909c9e07590f5a85d93c62712259fe14a883f7` (2026-10-13), MIT. Copied on
2026-10-15 from a clone of that commit's `skills/install-anti-slop/assets/anti-slop`
(tree `54b50f11bed7f52ca1948f8802f4df591644762f`; the skill folder is tree
`97962dc9fad565ca7695bf57805d9d0138ce1def`).

The pristine base for the next update is that folder at that commit. Every file
here matches it except `LICENSE`, this one and the source changes under Local
deviations.

The update from `c44ef22ca116d0ba62a3ff663a0bd13a3f3fa40b` (tree
`a7831feb0c097943ac813ddcb1367e26eef52da5`, the base of the 2026-10-08 copy, which
matched it byte for byte) brought one upstream change, `d2a9aea`:
`require-readable-spacing` keeps consecutive single-line bindings grouped at any
scope, module scope included, unless a binding has its own leading comment
(`rules/require-readable-spacing.ts`, and `createPaddingLineRule` taking
caller-defined statement types in `vendor/eslint-stylistic/`). Nothing local
needed merging.

## Files

- `index.ts`, `rules/`, `shared/` — the generic plugin, registered in
  `bunfig.toml`'s `[lint]` as `anti-slop`.
- Upstream's `effect/`, the opt-in Effect plugin, is left out, since ttheme does
  not depend on `effect`.
- `vendor/eslint-stylistic/` — ESLint Stylistic's
  `padding-line-between-statements`, which `require-readable-spacing` runs on,
  with its own `LICENSE` and `UPSTREAM.md`.
- `LICENSE` — upstream's MIT license, verbatim (blob
  `69239ead1ed4a05db45c0da08d1b8f64c0a76ee4` at that commit). The skill bundle
  does not carry it.

## Local deviations

Upstream writes the rules against oxlint's JS plugin API, `@oxlint/plugins`.
`bun lint` runs them without it, so the source differs from upstream's in two
ways, which an update applies again:

- Every import from `@oxlint/plugins` names `../plugin.ts` instead (the
  relative path to `tools/lint/plugin.ts`), and `eslintCompatPlugin` is
  `definePlugin`. `plugin.ts` holds `defineRule` and `definePlugin`, which
  return what they are given, and the types: `ESTree` is typescript-estree's
  nodes from `@typescript-eslint/types` under oxlint's names (`estree.ts`),
  the rest is the part of ESLint's API the rules call. Bun runs `createOnce`
  itself, so nothing adds `create`.
- `bun lint` hands a rule typescript-estree's tree, where a field a node
  lacks is `undefined`, not `null` as in oxlint's. Where a check only knew
  `null`, as for the `typeAnnotation` of a mapped type or an index signature
  in `shared/dictionary-types.ts` and `rules/no-unsafe-dictionary-type.ts`, it
  takes `undefined` too: `type M = { [K in 'a'] }` threw there and stopped
  the run.

Type checked against `plugin.ts`, the source has errors that change nothing
at run time, where it reads oxlint's tree: `Program`'s `parent` is `null` in
both trees, every node has `start` and `end` in both, and typescript-estree
has no `ParenthesizedExpression`, `TSParenthesizedType` or
`V8IntrinsicExpression`, so those branches never run. No tsconfig includes
`tools/`.

The configuration differs from what the skill installs:

- `require-safety-comment-for-type-assertion` is off, because first-party code
  carries no comments (`AGENTS.md`). `no-chained-type-assertions` and
  `no-widen-then-assert` stay on.
- `no-conditional-empty-object-spread` is off: `...(x ? { k: x } : {})` is
  how ttheme builds an object with optional keys throughout (164 places when
  the rule came in), and with `exactOptionalPropertyTypes` off the statement
  form it asks for would only trade expressions for mutation.
- `no-runtime-typeof`, `no-unknown-parameters`, `no-unknown-returns` and
  `no-unsafe-dictionary-type` are off in the files one of `bunfig.toml`'s
  `[[lint.overrides]]` lists: the modules that decode a file or a response into
  ttheme's types by hand.
- `bunfig.toml`'s `[lint]` turns off the rules Bun runs by default and names
  every rule it runs; `mise run lint` runs it.
- `bun fmt` and `bun lint` skip this folder (the ignore patterns of
  `bunfig.toml`'s `[fmt]` and `[lint]`), so it keeps upstream's formatting.

## Dependencies

`@typescript-eslint/types` is pinned exactly; it only types the source. Bun
runs the rules, so a Bun upgrade is what can change how they behave.

## Verification (2026-10-15)

- `mise run slop` over main (`93ed484`) found 6,652 problems: 6,271 of them
  `require-readable-spacing`, where the 2026-10-08 copy found 6,605 on the same
  tree, and the other rules' 381 unchanged. The copy still runs on
  `@oxlint/plugins` 1.87.0.
- The skill bundle ships no tests. Upstream keeps them beside each rule, in
  `src/rules/*.test.ts`, which `d2a9aea` extended for the grouping.
