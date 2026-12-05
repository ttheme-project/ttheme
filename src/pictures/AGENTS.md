# src/pictures

Decoding, drawing and fetching pictures.

- The `<palette>.conf` a picture's terminal reads has one grammar, owned by `conf.ts`: the kitty watcher, the WezTerm module and the shell layer read it through readers generated from the same constants.
- Every `<palette>.conf` is a view regenerated from `images.json`.
- Anything a palette's `[[picture]]` lists is fetched only when the palette is newly installed or the list gained it, so a picture the user dropped stays dropped. An update moves or takes off a picture only while its tuning is still the one the list gave, as dpkg treats a conffile: a picture the user retuned is theirs.
