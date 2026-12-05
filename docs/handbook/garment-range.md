# Design: Garment range

New garment types, started Nov 7, 2026 when Cat broke the feature freeze for them ("I want to do all, break
freeze"; "Move forward": everything at once, no second wave).

## What it owns

- **Jumpsuit**: the top and the trousers joined at a waist seam, the body cut a little longer so you can sit.
- **Knit dress**: the T-shirt carried on past the hip.
- **Hoodie**: the T-shirt in a sweatshirt knit with a lined two-piece hood.

Other gaps from the Nov 6 flexibility rating belong elsewhere: trousers and tee in All round and the 80% mixed-design
rate (All round quality), pockets, jacket and trouser options (styling options), your own fabric photo (Fabric).

## Rules

- Option sheets first; mock-ups only until Cat says "apply". The round 1 sheet (Nov 7) is in project files
  `garment-range/` and linked from the business plan.
- All three launch **In testing** (registered in `src/launch.ts`); the tags come off only after testers sew them.
- New garment code goes in its own files beside the old (CLAUDE.md rule 4). While the testers sew (Nov 16 to Dec 6)
  the launch garments' patterns (skirt, top, dress) don't change unless it is a fit fix testers asked for, and the
  golden-copy tests stay green.
- Each new garment gets its pattern sweep, fit sweep, print and DXF checks, and its Front drawing check, like the others.
- Releases go out on Cat's "ship" with everyone else's.

## Next collections

- **Spring 2027 house drop, designed by Cat's partner** (Cat, Nov 16): about three pieces, credited "Designed by" him,
  in the house drop slot before the sewist open call (Drop 01, Jun 24, 2027, unchanged). It starts after the Jan 18
  fit gate with a one-hour kickoff in late January: he brings a mood board and about ten rough sketches, and Design
  turns his picks into drawings, still mock-ups until Cat says "apply". Contributor terms are signed first. Nothing
  goes to him until Cat sends it.

- **Kids collection** (Cat, Nov 29): its own collection, not small copies of the launch pieces, for ages 2 to 10.
  Babies are out of made-to-measure, because a baby changes size every few weeks. Work starts now, on spare capacity
  only, never ahead of fit week or the Jan 18 gate: four basic blocks (top, skirt, trouser, dress) to mid December,
  each checked on CLO's kid bodies behind adult work; collection and styling options as an option sheet in December;
  kids era pieces in January. Safety is built in: no drawstrings anywhere (Health Canada, sizes newborn to 12 at the
  hood and neck, 2T to 16 at the waist and hem), no buttons that can come off for under-3s, no sleepwear, no photo
  reading for children. Kids drafting goes in its own files and starts In testing. No kids fit testers before
  Jan 18. Body numbers, groundwork and sources are in project files, kids/ (kids-and-baby-groundwork.md).

- **Home** (Cat, Dec 5): in the same app, drafted to the buyer's own window, seat or bed, and made for the unusual
  shapes shops can't serve (pointed, raked, arched and sloped windows; bay seats, van and boat cushions; odd mattresses).
  Run like kids: spare capacity only, never ahead of fit week or the Jan 18 gate, hidden behind the owner view and In
  testing, nothing tester-facing before Jan 18. Home skips body measuring: you pick the window's shape and give 3 to 6
  numbers taken from the floor, and get a cutting table, metres to buy, where every join falls (inside a fold for
  sheers) and a full-size printed template for a shaped top. Order: curtains and sheers first, then Roman blinds and
  odd-shaped cushions (Cat's pick pending), then bedding for odd beds; chair and sofa slipcovers later; plain cushion
  covers and table linen are not worth building on their own. Code in `src/engine/home/` (curtains first, matching the
  friend's window plan `cut_plan.py`); plan in project files, home/. Owner: Product: Build the home collection.

## Where it stands

- Nov 7: round 1 sheet sent (J1 to J5 jumpsuits, K1 to K5 knit dresses, H1 to H5 hoodies), waiting on Cat's pick.
- Nov 7: Cat kept all fifteen ("All"). Built: `engine/knitDress.ts`, `engine/hoodie.ts`, `engine/jumpsuit.ts`,
  `engine/knitBands.ts` (rib bands), `engine/rangeFlat.ts` (flats; the hoodie's hood is drawn down on the form so the
  face shows), `engine/rangeGuide.ts` (sewing steps), `rangePrintable.ts` (notes, spec, lays),
  `garmentRange.ts` (choices, Looks, names) and `screens/RangeStyleScreen.tsx` (one style page for the three, Looks
  from the garment menu). The T-shirt draft gained an optional carry past the hip and a sleeve length; its own
  default is unchanged. The jumpsuit's back zip runs 20 cm below the waist; its crotch is 2 cm lower and its crotch
  seam 4 cm longer than trousers' (`BODY_RISE`), with shorts pinned to where trousers' shorts land.
- Checks: every option and Look is in the pattern geometry and DXF sweeps (`rangeDesigns.ts`), and the three are in
  the 300-body fit sweep on their own random stream (so the other garments' designs are unchanged). All pass.
- Stills: `e2e/garment-range-stills.spec.ts` (RANGE_STILLS=<folder>).
