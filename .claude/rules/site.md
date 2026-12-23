---
paths:
  - "site/**"
---

# site/

`app/globals.css` holds the design system.

## Server and pages

- `onError('global', …)` goes before every route in the chain.
- A group's `derive` answers a miss with `status(404, …)`, never a thrown error class.
- Every HTML response goes through `page()` (`app/document.tsx`), and every Markdown one through `app/markdown.ts`.
- Every page of the sitemap has a Markdown copy in `lib/copies.ts`, and the build fails on one without. The copy answers `<page>.md` and the page's own address under `Accept: text/markdown`, is what a docs page's copy button copies, and is all the search agents ask (`AGENT_SEARCH_PATH`) looks through: a fact a page gains goes into its copy too.
- A prerendered page is a static file on Vercel, so a header `page()` sets for every page (`Vary`, `Link`) is also set in the routes `output()` writes (`build.ts`). A page fetched ahead (`Sec-Purpose`), written by either, goes without `Vary`: Safari asks for it as `*/*` and then opens it as `text/html`, so with `Vary: Accept` it drops what it has and asks again.
- A docs page is dated by its Markdown file's last commit, never by the build: git's where the clone is whole, and GitHub's on Vercel, whose clone is shallow, since GitHub takes 60 requests an hour from an address without a token, and one made from code (`made`) carries no date, since a commit to its source often changes nothing a reader sees.
- A canonical link, `og:url` and a card's URL are on the production origin (`SHARE_URL`), never a preview URL.
- A share link's page is `noindex`, and `robots.txt` never disallows `/builder/`.
- Every page's title and description come from `lib/titles.ts`.
- The server bundle reads no file at run time: wasm and fonts go in through the macros in `lib/embed.ts`.
- Only the name lookup (`NAMES_PATH`), a work's cast search (`castPath`) and the page of a work no marketplace has a palette of ask outside at run time through `lib/lookup.ts`; a share link's credits (`lib/credits.ts`) and its card's picture (`lib/shot-card.ts`) ask the boorus through `src/pictures/booru-net.ts`.
- The build reads the name index through `theIndex()` (`lib/art-source.ts`) alone, and `snapshot()` has it keep what it reads in `node_modules/.cache`, a folder Vercel carries from one build to the next: GitHub Pages refuses an address (429) that asks for some thousands of files within minutes, and a refused build fails.
- A share link's card is the screenshot `src/core/shot.ts` draws, the one `ttheme share` copies, with its picture drawn as `ttheme add` would and only when the post passes `add`'s rating and block filters; a card whose picture could not be fetched is cached for a minute.

## CSS and markup

- The site works in every browser Baseline calls widely available; anything newer is an enhancement with a fallback.
- A relative color sits behind `@supports` over a `color-mix()` fallback, and a newer DOM API behind a check.
- Read a CSS feature's floor from `web-features`, never from Playwright's WebKit.
- There is no second theme: every token maps onto the slots `--bg`, `--fg`, `--cu`, `--se` and `--a0`–`--a15`.
- Every page lies on `--bg` alone, with no pattern, wash or second tone behind it: color comes from the palette's tab, the landing's field, a work's picture and the footer. A part that stays in the page is told by its hairline and shadow, and glass is for what floats over the page or lies over a picture.
- Text, radius and spacing come only from the design system's scale; arbitrary values are for layout tracks, breakpoints and blur.
- A new `--text-*` size is also added to `cn`'s tailwind-merge config (`lib/utils.ts`).
- A UI part in `components/ui/*` keeps its looks as `cva` variants, renders `data-slot` and carries no `dark:` variants; a feature component never passes it a long `class`.
- Spell out a Tailwind class whole for each value; never build a class name from parts.
- A link off the site opens in a new tab with `rel="noopener"` and ends in `NewTab`.
- A stylesheet that turns on an OpenType feature adds it to `FEATURES` in `build.ts`.
- `translate="no"` goes on the element that holds a name or a command, never on one that also holds prose: a sentence with a name in it wraps just the name, and a client writes such a sentence as a `Phrase` (`say()`, `announce()`).
- Every `code`, `kbd`, kaomoji and `pre` but a `TerminalScreen` of prose is `translate="no"`, and so is every work's native name beside its `lang`.
- A label with a name and words in it is page text, a control's own `sr-only` span or an `aria-labelledby`, never `aria-label`, `title` or `alt`, which a browser translates whole; a label that is the name alone sits on a `translate="no"` element.
- A translated page rewrites `<html lang>`: a rule that picks a typeface by language reads it from there.
- In forced colors a swatch takes `forced-color-adjust: none`, and nothing that holds text does.
- A page wrapper that is a `grid` takes `grid-cols-[minmax(0,1fr)]`.
- A swatch that stands for a palette is one element, never one element per color.
- A box that scrolls goes in a `ScrollArea` as its first child, and the page's own bar is the `ScrollBar page` in `app/document.tsx`: both lie over the content and take no room. A browser's own bar stays on touch, in forced colors and without scripts (the `bars` and `lines` variants).
- Only a long list of works marks its bar, one `tick()` a section, and the header's search marks none; a docs page's bar carries none, since its TOC names the same headings.

## Client code

- Interactivity is vanilla TypeScript in `client/`: a custom element per widget, reading its data from a `<script type="application/json">` the server wrote with `json()`.
- Only a file in `client/` may do something just by being imported: `sideEffects` in `site/package.json` says so, and the bundler drops any other file whose exports go unused, so an effect put elsewhere is lost without an error.
- A list of palettes is fetched, never inlined, and no widget waits on it to show what the page drew.
- A widget re-renders a fragment with the same KitaJS component the server used.
- The builder draws what is in sight as a color moves. A part inside something hidden or closed waits in `#unseen`, and `#show(true)` draws it in the task that opens the panel, the popover or the fold around it: a new way to open one calls it too.
- The header's search is one list of works. A row with a chevron folds and unfolds its palettes under it, one work at a time, and a row without one, as every hit of a query is, opens the work's page. The palettes past the first rows of a work wait behind Show All.
- A fold in the search lays the list out at once, scrolls it so the row pressed stays under the pointer, and slides the rows over the palettes from where they stood (`#slide`): whatever changes a height in the list goes through it, and what transitions inside a row never moves the rows after it. Typed results take their place with no transition (`data-still`), a screenful first and the rest a few a frame.
- The row lit in the search is marked along its picture's slant, never at the panel's edge: beside the panel the landing's ground is the cursor color too, and a mark there reads as a notch in the panel.
- The header's search never says a work is missing before the name lookup has answered. What it showed dims while the typing goes on and gives way to empty shapes at the pause (`data-wait`), and the line at the header's foot runs once the lookup is late (`data-seeking`). The panel keeps its height through all of it, a late answer moves neither the highlight nor a list the reader has scrolled, and a palette is tried on only once the typing rests.
- A work's picture in the search is framed by the file it is (`FRAMES` in `lib/search-data.ts`), so a picture a source swaps takes the middle again and never another picture's frame.
- Every command a page offers to copy is a `CommandRow`.
- A tip shows only after a copy (`flash()`), never on hover or focus; the docs' floating back-to-top button names itself on hover and focus, and a support table's mark opens its note on hover.
- A keyboard shortcut goes through `client/keys.ts`, and a single key never fires with a modifier held, in a field or during an IME composition. A letter in a shortcut is matched with `letter()`, so the key works whatever layout is on, such as ⌘ㅋ for ⌘Z.
- A search field is `autocapitalize="none"` and `autocorrect="off"`.
- A scroll listener reads the layout in the capture phase on `window`, before the scroll bar writes, and writes in the next `requestAnimationFrame`; with nothing open or in view it returns before it reads.
- `Dialog`, `Popover`, `Tabs`, `Collapsible`, `Combobox`, `Toggle` and `ToggleGroup` are Base UI's parts on native elements, with Base UI's event and attribute names; a feature only composes them.

## The worn palette and motion

- A palette's address shows that palette in the workspace's preview pane only.
- A window that shows another palette sets the slots on its own `TerminalFrame` only. The landing's tour alone colors what is behind its window too, from 1180px up: `--tour-field`, the cursor color of the palette its window wears, on the hero's color field and the strip at the page's side.
- Another palette's color is written as `light-dark(<light>,<dark>)`, and a text that depends on the mode goes inside `ByMode`.
- A text that names the worn palette is drawn from the page's vars, never written into the markup.
- The mark `>ω` has one source, `src/core/mark.ts`, and `--mark0`–`--mark2` are derived, never stored.
- `WEAR_SCRIPT` keeps its own copy of the lift (`LIFT`): change both together.
- `BAR_SCRIPT` keeps its own copy of how a bar is measured (`#look` in `client/ui/scroll-bar.ts`), so the first paint has it: change both together.
- Regenerate the Nunito advances (`headlineEm`) whenever the Nunito package changes.
- Never fade the slots with a CSS transition or animation.
- The worn slots arrive on `<html>` and a script writes them on `<body>`: read one with `slot()` (`client/settling.ts`), and derive a token from them on `body`, since Blink restyles everything when a variable on `<html>` moves, whatever a block sets itself. An inline script looks on the body first as well (`HANDOFF_SCRIPT`): a page that comes back from the browser's cache still has there what it was left in.
- A page that comes back from that cache puts on what was picked meanwhile, as a page loaded anew does (`dress()`). The landing keeps the palette it was left in, since it answers `onMode` itself.
- A palette fades over what is in view alone. A block out of sight waits with the palette it had (`data-waiting`) and takes the new one after the fade, a few at a time, or in the frame a scroll, a resize or a change to the page's elements brings it near: a token derived from the slots goes in the rules that name `:where([data-waiting])`, and a rule about the fade matches `:is([data-settling], [data-settling] *, [data-settling-self])`.
- Nothing works out a selection's colors until something is selected (`data-unselected`, `lib/selection.ts`), and a script calls `selecting()` before it selects text. Turning them on restyles the page once, and Blink fires `selectstart` on a plain click as well, so a press turns them on only as it moves.
- During a palette change read layout first, write after, and scroll in the next frame.
- A selector that an attribute set on `<html>` during a change reaches ends in a compound with an attribute, class, id or tag of its own.
- The route progress bar (`route-progress`) is a 2px line that fills from the left along the window's top edge. Once full it stays where it is and fades, its left end first, and a faint strip (`::before`) is the last of it to go: nothing runs off to the right. It moves only `opacity` and `translate`, never through a custom property animation or an `animation-delay` before a page is left.
- Every change of page draws the bar, however fast it is: a link, a script's `location.assign`, the browser's back and forward, from its cache (`pageshow`) or loaded again (`back_forward`), and an address a page pushes for itself, as the workspace does for each palette. An anchor and a `replaceState` stay on the page and draw none.
- Nothing holds a link back for the bar. WebKit draws nothing more of a page once a link opens, and keeps only an animation moving that its layer already has, so there the bar starts as the mouse presses, unseen for its first 0.1s, and waits 0.1s after the release for the move, which WebKit tells of late. A page left by a key or a touch shows none there, and the next one draws the whole of it.
- The page that arrives holds the bar where it was until it is parsed and on screen itself, two frames on, and only then runs it to its end (`data-arriving="done"`): WebKit sets an animation off before it shows a page's first frame, so on a heavy page the run was over unseen.
- The route record is written at `navigate`, never at `pagehide`, and says when the bar started only once it has been drawn. The next page reads it at `pagereveal`, since a prerendered page ran its head before the click.
- A link's page is opened ahead once the mouse has rested on it for 65ms (`data-ahead`, on two links at most), and as it is pressed: by `PRERENDER_RULES` in Chromium and by `PREFETCH_RULES` in the others, since a browser given both asks for the page twice.
- A page that asks outside never keeps its visitor on the one before: past 0.1s `foundWork` answers a browser with `WorkOpening`, laid out as the page will be and kept by no cache, and `work-opening` fetches the same address and puts the whole page in between the header and the footer, which stay. A browser drops that fetch as its visitor leaves, so a failed one opens the page anew only while nobody has left: `navigate` says so on an iPhone, which has no `beforeunload`.
- A terminal's cursor blinks a cover by `opacity`, never the cell's `background-color`.
- The head's inline scripts share one global scope: keep each script's variables inside its functions.
- A value the server writes into an inline script goes through `json()`, never a bare `JSON.stringify`.
- `respeculate()` never runs in the task that picked the palette.

## Layout

- Every page with something to pick stands on one line: what is picked is on its left (`Side`, the docs' pages, `WorkspaceSide`), what it shows is on its right, and the hairline between them runs from the header's foot to the footer, `--rail` from the page's own left edge. Such a page takes the `wide` header, so the mark stands over the list. Below 900px the list is a strip or a panel above what it shows, with the line under it.
- A line ends on another line, on the window's edge or on the edge of its own column, and fades where it would end on nothing. The line between the columns (`hairline-left`) fades in under the open header, and the one right of the docs (`hairline-right`) also fades out over the footer's bare side. The workspace's header is never open, so its lines are `.workspace`'s own and start 8px above it, to meet the header's line where that steps up.
- The columns share their sizes on every page: the left one's rules run from the window's edge (`--bleed`) to the line, its rows keep `--rim` clear of the line for the scroll bar, its list scrolls under the rule below its head, and what the page shows starts `--main-inset` from the line.
- A list opens each row with a line and closes with none, and columns side by side each open with their own.
- A marketplace's shelf fills whole rows before `See Every Work`: how many works it shows follows how many columns there are (`shownOf`, `tiles-three`, `tiles-five`).
- Credits and the pages for what is missing have nothing to pick, so they are a stage instead: the title, the stickers or the face large and in the middle, the rest under it.
- A character on a work's page is a link to its palette that `work-page` turns into a pick: it dresses the page's one terminal window, and a palette that did not load is followed as the link it is.
- A work's picture starts at the line and melts into the page before anything but the terminal window lies on it, and its height is `--work-hero` for the picture and its edges alike.
- A palette's colors and contrast checks stand beside its window from 1200px (`beside`, `WorkspaceDetails`), under it on a phone, and in the bar's popovers between the two.
- The header's breakpoints are its row's own, written only in the custom variants in `globals.css`; a part added to the row, or a label that grows, means measuring the row again at every width.
- No header part that cannot shrink gets `min-w-0`.
- Tailwind's `max-[Npx]` is exclusive and `min-[Npx]` inclusive, so a pair takes the same N.
- The header is 50px tall (`--header`) on every page and at every scroll, and its hand-off between pages is CSS animations, not script.
- The header is the page's own color, and one 2px line in the palette's cursor color runs along its foot: it steps up at 45° under the current page's label, and the palette's tab stands on it. Opening a `Popover` with `dock` (`client/dock.ts`) lets the line down around it, under the labels for a menu and under the field for the search, and the link at its foot (`data-dock-go`) stands on the line as a tab too. A menu that would end near a foot of the palette's tab ends on it, so its side runs on into the tab's slant.
- At the top of a page the header is open: no fill, no line, the palette's tab ending 7px above the foot, and the page's own ground, picture or color behind it. `TOP_SCRIPT` (`lib/top.ts`) marks that as `data-top` on `<html>`, from 24px on the way up so the bar is gone as the page lands, and `--barred` (0 or 1) brings the bar in on scroll, under an open docked panel, on a keyboard focus and in a `fixed` header. Each part follows it by itself, in the time the header sets for it: the fill's `opacity` (`--lit-time`) moves off the main thread, `--sole` lets the tab's lower edge down to the line (`--seat-time`), `--run` draws the line on `nav-notch`, and on the landing `--lit` and `--wipe` color the tools and the tab. Nothing else in the header listens to the scroll.
- The bar and its line are one element across the whole header (`nav-notch`): two that meet show the joint while they fade.
- A variable that moves each frame sits on the element that draws with it and stops there: `nav-notch` and a docked `Popover` set theirs back on their children, or each frame restyles everything they hold.
- What belongs to the page passes under the header: a part that scrolls keeps its `z-index` below the header's 10, and `place()` keeps a `Popover` with `align` under the header's foot, then cuts it along the line's own steps once its anchor scrolls under. A `note` is never cut by the window either: with room on neither side it lies over its anchor and lets the pointer through.
- What the open header lies on keeps its text readable: from 1180px up the landing's tools take `--bg` over the color field and the palette's tab turns over, since its own color is the field's, and `--veil` over a work's picture holds 4.5:1 on the pictures it was measured on.
- The line, its step and the palette's tab are drawn over the row's own layout, right before any script runs: script only moves them.
- From 980px of row the tools are as wide closed as the open search makes them, and `data-find-hint` has its glass and words where the field will: an open only folds the palette's name away. Move one with the other.
- The mark and the name in the palette's tab stay on the row's middle with everything else: only the tab's lower edge moves, to stand on the header's foot.
- As the search opens, the tab's slant runs on into the panel's corner and `data-dock-wedge` fills what lies under it, in step with the tab's width (`client/tools.ts`), until the name is folded away. `--sole` sits on the button around the tab, since WebKit drops an element's width animation while a variable of its own moves.
- Every terminal window the site draws goes through `TerminalFrame` (the builder's `MockWindow`), and nested corners share a center.
- One stylesheet colors every terminal screen: never color a run with a class or an inline style.
- A kaomoji is always `aria-hidden`.
- The landing's hero never moves under its visitor.
- The landing's tour is one terminal that plays by itself while it is in view, and it stays in one tab of the hero's cast, `TOUR_TAB` until a visitor presses another: a scene may leave that tab or change its palette, and every chapter starts in it and ends on it as it was. A pressed tab carries the moment over to its own character, never back to the chapter's start: `momentAt()` keeps the place, or goes on to where that tab wears its own palette again, and the colors and the picture melt from one to the other. So a screen that names its palette is captured once for each of the cast. `filmOf()` (`lib/tour.ts`) turns a chapter's takes into timed shots, one animation on the chapter's bar is the clock, and the script writes only the rows that changed. The story names a frame's rows and boxes by their words, never by number, so a new capture keeps them, and `site:check` and the build fail on words a frame no longer holds (`checkTour()`), never the server as it starts.
- Every moment of the tour rings the part of the screen it is about in the window's cursor color and dims the rest, with no words of its own over the window: the text beside it says what the part does. The ring lies over the window and keeps its line where the screen under it is scaled. The chapter about tabs rings the pressed tab and dims nothing, since the whole window is what changes there.
- The chapters run in the order a visitor meets them: ttheme set up in the terminal they have, a palette picked, dressed and read on one tab, then given to every tab, project and setup, then shared (`lib/tour-chapters.ts`, and the story in `lib/tour.ts` in the same order).
- Only a chapter whose command a visitor would run next offers it, as a `CommandRow` under its text: `ttheme pin`, `ttheme preset`, `ttheme marketplace add` and `npx ttheme init`. While that row is under the pointer, has the keyboard's focus or was just copied, its chapter plays again instead of moving on.
- Nothing in the column beside the tour moves while it plays: every chapter's title keeps its place and one size, on one line at the width of the column, and only its color says which chapter plays. The text and the command stand in one slot under the titles, as tall as the tallest of them. Without scripts and in print each text stands under its own title.
- A visitor cannot scrub the tour, so each chapter opens on the screen that makes its point, whole from its first moment, and only then moves: nothing in it is typed out, no chapter starts at an empty prompt, and nothing holds the story but the pause button, the window being out of sight and reduced motion, under which it starts paused on each chapter's last shot.
- Every screen of the tour is captured from ttheme (`mise run site:tour`), the narrow ones a phone shows as well, in a home and an environment of its own: nothing of whoever runs it shows, neither their settings, their tmux config nor their marketplace, so Usanuko is listed there among the official palettes (`tools/tour/guest.ts`). Only what `git` and `ls` print is staged (`tools/tour/shell.zsh`), and a change to what a scene shows captures it again, never edits `tour.json`.
- From 1180px up the hero's color field runs on behind the tour to the terminals' list, so the tour draws none of its own there, and `data-touring` on the stage puts the characters away meanwhile. Below that its title and window stand on a field that starts where the hero's ends, in the page's own color.
- The CLI's scenes are computed inside the render, so the browser bundle holds none of them.
- A button that looks pressable always goes somewhere.
- The builder's text is labels, values, commands, warnings and problems, with no sentence that repeats what a control's label says.
- The builder bar's squeeze stays media queries.

## Traps

- Two polygons that share an edge both blend their pixels there, so the one beneath shows through as a hairline: the header's fill stops halfway under its line, never at the same foot, and a docked panel starts 2px above the line it opens.
- In forced colors Firefox puts a plate in the nearest background's color behind every text: a line drawn as the background of an element that holds text hides that text, so a pseudo-element draws it.
- A name registered with `@property` is typed for the whole site, and one component's length is another's number: grep a variable before registering it.
- Lightning CSS writes an `animation` shorthand that names no keyframes as `animation: none`: a rule that leaves the name to another rule takes longhands, and CSS is checked on a built site.
- Blink keeps one invalidation set for every `:has()` on the site, read off the first part of each rule's last compound, so one rule widens them all: what follows a `:has()` names a rare attribute first, never `*`, a bare tag or `data-slot`.
- `html`'s `scroll-padding-top` is `--clearance` written out in numbers: with a `var()` in it, Blink restyles the whole page each time the search takes or loses the focus. Change both together.
- No `*` rule reads a variable, and neither does a `::selection` that always matches: either makes Blink restyle every element in full when an inherited value changes.
- WebKit rounds the box it draws an SVG image into to whole pixels: a mask that is a strip of frames takes `preserveAspectRatio='none'`, or WebKit keeps its ratio, shrinks it and slides the first frame out of its box.
- Setting `hidden` to what it already is restyles the element and asks every `:has()` about it again: what runs each frame uses `toggleAttribute('hidden', …)`.
- A rule that follows a popover's or a fold's open state ends in an attribute or a class of its target alone (`data-dock-body`, `.fold-mark`): one that ends in `data-slot` or a bare tag restyles everything inside as it opens and closes.
- An `aria-*` that must read `false` is written `String(value)`.
- `kita-html check` takes `.map()` over an array from a JSON import for unescaped content: give the array a typed constant first.
- `Bun.build` lowers no built-in.
- `overscroll-contain` on a list beside a page that scrolls stops the page under the wheel in Chrome, even where the list has nothing to scroll: it is for a popover and for an app that does not scroll.
