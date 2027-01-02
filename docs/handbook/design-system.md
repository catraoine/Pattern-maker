# Design system: one style per role

Cat applied this on Nov 22, 2026, from the first clarity checks (playbook: one style per role). On Nov 29 she picked the quiet house (D4): small spaced capitals are kept for the wordmark, the four header steps, headings, the main button and the chapter buttons only; everything else reads in Instrument Sans, sentence case (`src/styles/55-quiet-house.css`). Every control with
the same job is drawn the same way on every screen, at every size. It sits inside the brand rules in
[brand-and-voice.md](brand-and-voice.md): Chakra Petch for buttons and small labels, Archivo for headings, Instrument
Sans for reading; square corners; one fill per screen.

Before adding a button, link, tag or heading, find its role here and use that style. If nothing fits, ask Cat before
inventing a new one. The shared rules live in `src/styles/47-clarity.css`.

| Role | The one style | In code |
| --- | --- | --- |
| Main button | Champagne fill, 16 px Chakra Petch 500, spaced 0.1em, 56 px tall (52 px on phones under 480 px tall). One per screen, in view. | `button.primary` |
| Second button | 1 px champagne outline, 15 px Instrument Sans 500 in sentence case, 44 px tall (the quiet house, Nov 29). | `button.secondary` |
| Action link | 15 px champagne Instrument Sans 500, sentence case; › only when it leaves the screen. Folds (`summary`) read the same. | `.later`, `.link` |
| Link in a sentence | The sentence's own type, underlined. | `a`, `.link.quiet` |
| Back | Inside Style's steps a named "‹ Shape", on Sew it a named "‹ Cut it"; elsewhere the header ←. | `.step-back-arrow.named`, `.steady-back`, `.sew-back` |
| Next chapter | The last thing on the page, 56 px, full width on phones, at most 420 px at the right on a computer. Print ends in "Next: Cut and sew ›" (outlined, as Download is Print's fill); Cut it ends in "Next: Sew it ›" (filled). | `.chapter-next` |
| Close | Square, in the window's top corner. The enlarged view's shrink mark is square too, an icon with no word. | `.enlarge` |
| Done (a tool open) | One thin outlined word, top right, standing in the shrink icon's spot. Never a fill, never a different place per tool. | `button.done`, `.pe-open-tool.on` |
| Download pair | Download pattern (filled) and Download instructions (outlined) are the same height, 56 px. | `.print-go`, `.print-controls .stack` |
| Info | A lowercase i, not italic, in a thin square, 36 px, the same in every window and tool (Cat's I1, Nov 30). It opens the page for what is in front of you. | `.info-i` |
| Picked choice | 2 px champagne outline, never a fill. Views (Front, Flat, All round, Pattern) too. Only the pick is framed: unpicked choices, view tabs and garment tiles have no outline (Nov 29). Choices are 16 px and views 15 px Instrument Sans, sentence case. | `.on` |
| In testing | On a style choice, a small * after its name, with the question's own "* In testing: ..." line as its key. Anywhere else, the quiet word "In testing" in 11 px muted text, no box (Cat, Nov 29). Fit words are plain muted text. | `.testing-tag`, `.testing-why`, `.fitword` |
| Small label | 14 px Instrument Sans 500, sentence case, muted (spaced capitals until the quiet house, Nov 29). | `.eyebrow` |
| Headings | Page 40, part 28, section 22 (Archivo 600). A garment's description is 17 px sentence case. | `h1`, `.print-part h2`, `.sew-card > h2` |
| Reading text | 16 px; help lines 14 px muted. Nothing under 11 px. | `body`, `.muted` |
| Opens in place | A ruled row with + / −. | `.fold-pick`, `details > summary` |
| Extra tools | Print's tools sit in one fold, More for this pattern, at the foot of Print. Each tool is a ruled row with its name and one 14 px muted line: + / − opens it in place, and a tool that is only on or off is a tick box. Open means all tools and closed the simple view. | `.more-tools`, `.tool-row`, `.tool-tick` |
| Phone margin | 16 px on every screen. | `.main` |
| Help under a pick | The same short line on a phone and a computer. | `.explain-short` |

## The rules under every screen

The composition audit (Cat, Dec 24: "we must fall in love with every element"; Dec 25: "I really want to as much as
possible have intentional design systems") found that the role table above was kept, but nothing said how the roles
sit together: where a column's edge is, which sizes may share a block, how lines end, how far apart things sit. Each
screen had settled that its own way. These are the rules now. Since Dec 24 every new or changed screen, from any
department, follows them; anything that doesn't fit gets a change to this page for Cat's pick, never a one-off.

**Type scale.** Headings 40 / 28 / 22 (page, part, section). A garment's description 17. Reading 16. Controls
(buttons, choices, views) 15 to 16, as in the table. Help lines and notes 14. Small labels 12 to 14. Nothing under 11.
One block (a column of things read together, such as the words under a button) uses at most two of these sizes: its
words and its link share one.

**Alignment.** One left edge per column. Everything in a column starts on that edge: heading, help line, choices,
notes, links. Only a whole card that is centred as one (the welcome card) centres its contents, and then all of them.
Nothing inside a step is indented unless it sits in a box that is drawn (a fill or an edge); an invisible box gets no
padding. Words that share a row share a baseline (Draw beside the size words, view tabs side by side).

**Line endings.** A row's name keeps its line; the words beside it wrap instead. A short hyphenated word ("A-line",
"T-shirt") never breaks at its hyphen (`KeepHyphens`); a long one may, rather than run past its box.

**Spacing.** Steps of 4, 8, 12, 16, 24, 32 and 48 px. 8 between a control and its own note, 16 between items in a
list, 24 between groups, 32 to 48 between parts of a page. The phone margin is 16.

**Colour roles.** On black: words in ink cream (`--ink`, #efe4cc), quiet words muted, links and picks champagne
(`--gild`). On the wall: words in the wall cream (#f2ece0) and links in the wall champagne (#f1e3c0), one of each.
No other creams.

**Controls (Cat's picks, Dec 25).** Main button: champagne fill, 16 px spaced capitals at 0.1em, the same on every
screen and while it waits. Second button: a 1 px champagne outline, 15 px sentence case in champagne (14 px small),
never a fill; disabled grey, pressed ink. Link: champagne on black; on the wall, cream with a fine cream underline.
Slider: a hairline cream track and a fine champagne needle topped by a small pearl pin, 44 px tall to drag, never the
browser's round knob (the fabric colour bars keep their painted tracks). The eye: bottom right of every wall screen but the
waitlist page (Cat, Jan 1: confusing to a stranger), in the same 40 x 30 frame as the house button and on its right edge. Words on the wall: a sharp 1 px shadow over a soft blur that fades out round them (no box edge), and the
wall itself darkens towards its edges and foot, never black boxes. The words under a measuring page's Next: one left
edge (Next's), 14 px. A list of ways in (What would you like to make?): index rows, no boxes, a fine cream rule
above each row and under each group's last, a 44 px museum-linen swatch, 17 px words in the light weight. Garment
drawings on a tile: white paper (#f8f6f1) with a soft shadow on a woven linen card, drawn as a couture technical flat: near-black #221e19 hairline edge 0.5, sharp corners, seams 0.25 at 55%, topstitching faint; sleeves let down close to the body. A typed number in a list (Type all at
once): the list's own row, name at the left, a 5.5em box with a champagne underline and its unit after it at the right;
its reason shows under the row once the box is left.

**Drawn rooms.** The drawings inside the rooms (chapter rooms, wings, the Vault, house films) follow the Vault bar in
[brand-and-voice.md](brand-and-voice.md#the-vault-bar-drawn-rooms-art-and-films-dec-26); this page covers the screens around them.

**How it's checked.** The composition checker (project files `composition-audit/tools/zzComposition.ts`) reads every
still and flags a block with mixed edges, more than two sizes, a link bigger than its line, a colour change inside a
group, a word alone on its last line, or a row that isn't on one baseline. Each find is fixed or written here as an
exception with its reason. The rules are in `src/styles/89-composition.css`.

## Where controls sit in the drawing window

Cat applied this on Nov 28, 2026 ("We don't want things bouncing around too much, requiring the user to hunt for
buttons"). Every view of Style's window (Front, Flat, All round, Pattern, the enlarged view, Draw on it, Move points)
keeps each control in the same corner:

| Corner | What sits there |
| --- | --- |
| Top right | Enlarge, its mark alone in a thin square that matches the i, no word (Cat, Nov 30), or the shrink icon when the window is big. Move points sits just left of it. With a tool open, its Done takes the shrink icon's spot. |
| Top left | The i, which opens the info page: the open tool's (Fit map, Feel, Move points, Draw) if one is open, otherwise the view's. |
| Bottom left | Draft it ▶ on Pattern. With a tool open, the tool's how-to. |
| Bottom right | Draw, the one word, which opens the draw list upward into the window (Cat, Nov 29). Undo and Redo sit under the window, with Start again while Move points is open. All round has Fit map and Feel here, each led by a small picture (Cat picked B, Nov 29); it enlarges from the top right like every view, and a double tap looks closer (Cat, Nov 29). |

How a tool is taught (Cat, Nov 30): one button per tool opens its info page, with short clips at the top and the sewing explanation under them, so there is one way to learn each tool, not a Demo and a guide. Every clip shows the real in-app view, the chalk window with its paper and controls exactly as the app has them, never a tool cut out on black. A clip that no longer matches the app is re-recorded before the release that changes it (`scripts/record-info-clips.mjs`). The steps sit under the clip as words, the one playing marked, never burned into the picture.

Above the window, two lines at most: the garment's name with "Example body, Measure me" level with it at the right,
then Your tester look for a tester. The collection is a line in the name's drop-down, not a link of its own (Cat, Nov 29).
The header steps (Measure, Style, Print, Sew) each fit their word, with equal space between them.

Draw your lines opens in a chalk window like Style's, with one heading and its In testing marks in the window's
bottom-left corner. Done goes back to the view and size it came from: enlarged stays enlarged, and Front stays Front
(Cat, Nov 29). Draw stands on Front only: All round and Pattern keep their own tools in that corner, and Flat is a drawing to look at.

## The chapters after Style

Cat set this on Nov 28: Print, then Cut it and Sew it as the two pages of the Sew tab, joined by Next buttons instead of
"Part" labels. Cut it holds the fabric, the cutting layout, what you'll need and the toile; Sew it holds Sewing mode, the
step pictures and every step as a list. The phone's back steps from Sew it to Cut it to Print; the boxed ‹ Cut it and
‹ Print went on Dec 10, for the one back arrow below.

- **The tools follow the same roles (tools walk, Dec 29).** Style, Print, Cut it, Sew it and Sewing mode were walked as a
  round 2 tester at all five sizes and their strays brought back to the roles above (`src/styles/95-tools-walk.css`):
  every Done is the one outlined sentence-case word; fabric and colour step labels, the draw menu, the example line and
  Sewing mode's Start, Read aloud and drawing key are sentence-case sans; a closed fold takes no room; the Cut it layout's
  i sits bottom left and Enlarge is its own row; reading text on Cut it and Sew it stops at 40em on a laptop; the All
  round corner tools sit on the window's own corners. Sewing mode is drawn outside the page's main area, so a rule
  written for the page does not reach it: write its rules without that prefix.

- **Cat's picks on the tools sheet (Dec 29: 1B 2B 3B).** A fold is a quiet champagne line in sentence case, never a
  heading: Extras for this pattern, More files and Shop wool read like Print only some pieces. Small captions are
  sentence case: Front and Back under a flat, "Drafted to an example body", and fabric and colour names under their
  tiles (11 px there). On a laptop the cutting layout sits on the words' left edge at its full height, in a box of its own shape, with its i and Enlarge
  on its own corners; the phone is unchanged.

## Chapter pages and the one back arrow

Cat set this on Dec 10 (navigation map, 1A 2A 3A 4A). The app has three levels: the Maison, then the four chapter pages,
then three places in each. Every chapter has the same page as Style's: its name, its room drawn in a square, three rows
and its handwritten How it works. The rows are fixed: Measure = Measure me, My measurements, Try an example body; Style =
What to make, The collection, Style your piece; Print = Print at home, Print at a copy shop, More ways to print; Sew = Cut
it, Sew it, Fit your toile.

- A top step always opens its chapter's page at once, from anywhere, with no film and no Skip. Films play only in the
  house, when a door in the Maison is tapped.
- The Next at the end of a chapter (Measure's list, Style's Print my pattern, Print's Next: Cut and sew) lands on the next
  chapter's page, with no door.
- One back arrow, top left, with one rule: up one level. A place goes up to its chapter's page (What to make goes to
  Style's), a chapter's page up to the Maison. The guided measuring pages step back a page, so a slip never loses a
  measurement in progress; Style's steps keep their own named back.
- Carry on goes straight to the step you left, past the chapter's page and the house.

## How it's checked

The clarity checks' "one style per role" pass ([playbooks/clarity-checks.md] in the project files) lists every
button, link, play mark, back, close, tab, picked state, tag, label, heading, help line, fold and type size with its
computed style at five sizes, and compares them with this table. A role drawn two ways is a finding.

Stills and option sheets of the form, the wall and the welcome go through the design test set first (project files
`app-beauty/test-set/`, Dec 23): 22 real cases from Cat's turnbacks and OKs, an automatic check on each new still (no crop, a
neck rather than a flat-cut top, the form big enough on a phone, the stand in view where the page shows it, the sheet check)
and a by-eye list for the rest (real builds not rough mocks, unreleased decided changes included, house drawing style, even
padding, frame by frame for anything animated). Each new turnback from Cat becomes a case the same day.

## Expert standard: Head of Product

The bar: a senior product designer at a calm, well-made consumer app, shipping to people who are not technical and
are often on a phone with fabric in the other hand.

- **Usability heuristics on every new screen:** walked against Nielsen's ten (in particular visibility of where you
  are, plain words that match the sewing room, undo, error prevention, recognition over recall). A broken heuristic is
  a finding with a fix.
- **Accessibility, WCAG 2.2 AA:** tap targets at least 44 by 44 px (Apple's guideline; WCAG 2.2's own floor is 24),
  reachable by keyboard with a visible focus ring, works at 200% text zoom with no lost words, every image that
  carries meaning has words, nothing relies on colour alone.
- **Content:** plain English that a 9-year-old could read, as GOV.UK aims for, one idea per sentence, verbs on
  buttons, the same name for the same thing everywhere (design-system.md).
- **Test with people, not only with Claude:** three to five first-time sewists per big change find most of the
  problems (Krug's "three users a month"). Where real people aren't available, the pretend-tester walk is run and
  labelled as such, never reported as user evidence.
- **Measure what matters:** each change names which scorecard number it should move (visit to waitlist, printed
  patterns) and is checked a week after it ships.
- **Speed on a mid-range phone:** Core Web Vitals "good" (largest paint under 2.5 s, response to a tap under 200 ms,
  layout shift under 0.1) on the live site, phone and laptop.

Reference works: Nielsen Norman Group, "10 Usability Heuristics for User Interface Design"; Steve Krug, *Don't Make Me
Think* and *Rocket Surgery Made Easy*; W3C WCAG 2.2; Apple Human Interface Guidelines; GOV.UK Service Manual and its
content design guidance; Erika Hall, *Just Enough Research*; web.dev's Core Web Vitals pages.

Human review: real first-time sewists using the app (the fit testers' Help & feedback notes and their sessions) beat a
paid UX audit at this size. A paid accessibility audit is worth it only before a public sector or school partnership.
