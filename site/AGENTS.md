# site

The showcase site (Elysia 2 on Bun, deployed to Vercel). `.claude/rules/site.md` holds its rules.

- `site:dev` and `site:build` share `site/public` and `site/assets.json`: stop the dev server before a build.
- The user docs are Markdown in `docs/<group>/<page>.md`: one `#` title, then the one paragraph that is the page's lede and its description. `lib/docs.ts` holds the nav table and `lib/markdown.tsx` the syntax a page can use.
- The docs are written for the person using ttheme: what to run, what it does, what a terminal cannot do, never how it is built or measured.
- The function's `.vc-config.json` (`output()` in `build.ts`) copies what Vercel's own Elysia preset writes for a Bun function. Before changing a field, compare it with what the preset writes now: `vercel build` on a copy without `framework: null` whose entry imports `elysia`.
- `npx skills add ttheme.dev` reads `/.well-known/agent-skills/index.json` (`lib/skill.ts`). It serves the skill of the latest release, never main's, which may name a skill format no released ttheme has, so `release.yml` rebuilds the site once a release is out. `skill-source.ts` packs it again: the CLI wants `SKILL.md` at the archive's top, and `npx skills update` takes a new digest for a new skill, so the archive carries no dates and is stored, not compressed: another Bun compresses to other bytes.
