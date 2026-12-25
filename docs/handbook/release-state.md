# Release state

_Update this page whenever a release ships or a PR is queued._

## Now (Nov 21, 2026): how a ship works

Live: **release HD** (Dec 25, Cat's 9:02 am "ship"): museum linen form everywhere (stand, All round, How it works films re-cut), calmer drawings, the less cartoonish and chicer touches picks, true shoulders and a flat back in All round, no slits in the pleated skirt, the From history era details (In testing), the Gold Python Bermuda straight leg, the tester code out of the web address with a home screen step, fit photo flags (internal) and the privacy policy paragraph, photo reader garment words and its own test code, "In the fit test" tags, era print labels, a pieces-against-steps test, and handbook lines. On top of HC. Rollback = release HC. Releases CW to every release's commit, deploy id and rollback is in project memory (pattern-maker-releases-nov14), and the running list of what is
ready is `/mnt/project-files/releases/ready-to-ship.md`.

The ship rule (Cat, Nov 17, 7:47 pm):
1. Cat writes just "ship" in the Releases thread. Only a "ship" written there counts: no long line to copy, and a "ship"
   quoted from another thread does not.
2. Every thread reports a fix that is ready (green checks, on the latest main) to Releases in one plain line: what it
   changes, the PR and its head. Releases keeps the running list in `/mnt/project-files/releases/ready-to-ship.md`.
   Threads never give Cat text to copy.
3. On "ship", Releases first re-checks every thread for anything else ready, then deploys all of it together.
4. Releases replies with exactly what went live and anything held back, and why (for example still running checks, or a
   pattern change under the Nov 16 to Dec 6 freeze).
5. A fix that lands after a ship goes on the list for the next one.
6. At most one ship a day, around the 6 pm batch, unless a tester is stuck; Cat's "ship" always overrides it (Cat:
   "Apply", Nov 21). Each release reloads testers' open app and costs Netlify credits.
7. From Nov 16 to Dec 6 no tester piece's pattern shape changes unless Cat approves it as a fit fix; each release
   checks this.
8. Pattern fixes from the bug hunt and fit threads apply themselves once their checks pass (and CLO, when the shape
   changes), with no "apply" from Cat (Cat, Nov 25: "start auto applying these pattern fixes", then "add"). They still
   go live only on her "ship", and each one is listed in plain words on the ready list. Since Nov 27 the bug hunt's app
   fixes (screens, wording that fixes a fault, flows) apply themselves the same way (Cat: "add"). Cat still decides any
   change to a pattern or its steps that an active tester is using, to a launch pattern during the freeze, and any
   judgment of how a look looks.

Each release still runs the full checks on the joined code, checks the live site after, pushes main to match live and
saves a bundle to code-backup/.

## Nov 10, 2026: direct to Netlify while GitHub is suspended

Live: **release AB** b1c52c2 (Nov 10, 9:32 am Vancouver, Cat's "ship all except the lapel fix"): skirts and dresses for a
waist bigger than the hip; app journey fixes (Back returns where you came from, reload keeps your place, home-screen
icon, printing keeps the pattern, Back to the original style, blank pages explained, upright iPad Style, Email me the
PDF); a bust point at or below the waist no longer freezes the app; sign-in fixes (sign-in still hidden); All round
diagonal hems sewn whole, fuller-bust dresses no longer ride up, wrap fronts held at the waist; the moved-dart mark on
the dart that moved; Buy puts the exact yards in the shop's cart. Left out: the classic double-breasted lapel (collars
v6). Known: coat front=double shows its Front drawing in All round. Deploy 6af346fe742ffb4c37671460; rollback =
6af31f2b7bfac82828eba98c (AA).

**Release AA** 95076f3 (Nov 10, 6:42 am, Cat's "ship" in Fit): Rodica's pattern review (bust dart at least 3.8 cm with
the front armhole 1 cm shorter, neck estimate to the size tables, DXF notches on cutting-line points, pattern code on
the cover and title block, slant-pocket dress waist, empire band, armhole depth search) and the unusual-body tests.

Before: **release Z** 61af03a (Nov 9, 7:39 am Vancouver): release Y + Watch demos keep the chapter name above the
narration + a diagonal-hem skirt shows its flat drawing in All round. Netlify deploy 6af1db0780889c38b2491875;
rollback = 6af0aa003a857163ef1837b1 (release Y). Releases B to Z (Nov 6 to 9) went straight to Netlify; the full
list of commits and deploy ids is in project memory (pattern-maker-direct-releases).

How a release is done now:
1. Only the Releases thread deploys, and only when Cat says "ship".
2. Every change is built on the latest live copy in code-backup/ (release-z-61af03a.bundle, then the next).
3. Before shipping, list for Cat in plain words every difference from live beyond the intended change.
4. Run the full checks (types, lint, unit, end-to-end, dead code), build, deploy a draft, then make it live.
5. After shipping, check the live site loads with no errors and save the release bundle to code-backup/.

Releases no longer need bundling to save Netlify credits (Cat, Nov 10): ship each piece when it's ready and she
says "ship". Top-ups are cheap if credits run short.

On GitHub reinstatement: push the latest live head to main FIRST, then switch Netlify builds back on (they are
stopped so a GitHub build can't roll the site back). Netlify token expires about Feb 4, 2027.

## Before the suspension (GitHub releases)

**Release 72** (Nov 6, 2026, Cat's Nov 6 "Ship all"; #317, #318 and #319 merged together): the Watch clips and How it
works films re-recorded in the oxblood look (no black band; the play button appears just after the waitlist rises and
its first blink comes within half a second) (#318). Tops get a Cropped length (In testing), the plunge to the waist is
taped so it holds, and gathered folds are fitted whole (#317). The waitlist page's foot shows just Privacy; How it's
made stays reachable in the app (Cat's A, #319). Still open: #305 cami straps, #300 Kick Flare removal, #303/#299
handbook, draft #259.

**Release 71** (Nov 6, 2026, Cat's Nov 6 "ship"; #313, #314 and #315 merged together): patterns hold up on every body. The nightly walk over
20 random bodies found 716 pattern faults the example body doesn't show; now none (and none on 10 more bodies).
Cutting lines no longer fold over themselves at tight curves (jacket and coat fronts, some bodices, skirt facings and
yokes); the flared coat's front panel flares outward again; knife-pleat skirt marks stay on their own panel; pocket
and zip notches sit 2 cm clear of the hip notch; slant-pocket trousers keep the hip notch; dresses draft for a waist
close to the hip (the skirt hangs straight); the waist line runs smoothly into the dart (finished bodice waist reads
2 to 4 mm less) (#313). Style on a phone: See the choices pulls the page to the end of the step's choices before
Next shows, and every question starts folded (#315). The app's ground is oxblood (#120805, never black; projector mode stays black)
with warmer champagne and ivory type, new icons, and semi-narrow headings with a smaller wide welcome headline (Cat's
T3 + W2 and F2, #314; Cat's yes to adding it, Nov 6). The Watch clips, How it works films and social graphics still
show black and need redoing. Still open: #305 cami straps, #300 Kick Flare removal, #303/#299 handbook.

**Release 70** (Nov 6, 2026, Cat's Nov 6 "ship"; #307, #309, #310 merged together): Style's view line (Front, Flat,
All round) is a glider: a low dark track with the showing view as a raised block (#310). Four In testing options for
the Look 09 ruffle top rework: balloon peplum, plunge to the waist, full puff and bishop sleeves, lace drawn as a net
on All round; a sleeveless peplum top's shoulder holds closed (#309; Look 09 itself unchanged until Cat applies a
pick). The faults the automated checks found are fixed: balloon skirt notch, high-waist facings, sweetheart cutting
line, hood and back lining notches, words cut at page joins in printed PDFs, Check a file dart-leg notches, the hood's
Front drawing (#307). Not in this release: #305 cami straps, #300 Kick Flare removal, #303/#299 handbook.

**Release 69** (Nov 6, 2026, Cat's Nov 6 "ship"; #301, #306, #308 merged together): All round trousers hang flatter
(no seat bump, the front falls from the band, legs plumb), with Front pleats and Belt loops as new trouser options
(In testing) and Look 04 as the Gold Python Bermuda (#301). The How it works button blinks three times, then rests
(#306). Style on a phone is tidier: Draw clear of the form, a down arrow to the choices, a plain Next, a bar that
stays put, picks in the step list (P3), hems that glide and catch on each named length (#308). The Watch demo clips
and How it works film show the old Style screen and need a scripted re-cut. Held back: #309 ruffle top options (fit
check red; Cat said include once green), #307 automated-check fixes, #310 view-line glider.

**Release 68** (Nov 6, 2026, #304, Cat's Nov 6 "ship"): Help & feedback, the first small link at the foot of
Your account (Cat's H3): five short answers to what testers trip on, then Send us a note (one box, optional
screenshot; screen, app version and browser added). Notes land beside the crash reports in the report read-out.

**Release 67** (Nov 6, 2026, #294, under Cat's Nov 5 "ship"): All round shows each fabric clean and in its own
finish (no painted stripes on satin, plaid on linen or blotches on wool; velvet, cord and wool glow softly at the
edges, satin one broad sheen, leather a thin coat), and "Look closer" (or a pinch, double tap or trackpad pinch)
zooms about 2x so the weave reads. Rule 50. The How it works film's All round shots predate it.

**Release 65** (Nov 5, 2026, #297 with #295 and #296 merged in): the collection shows the SS27 looks as Cat settled
them (Butter Kick Flare, Gold Python Slip, Lavender Jacket, Gold Python Shorts, Ivory Palazzo, Blush Shift, Slate
Pleat Dress, Ice Peplum Top, Red Wrap Top, Red Pleat Skirt), and shorts and Bermudas draw in All round on a
full-length leg (micro shorts still tear; the lavender jacket's All round drawing is still not usable). Sign-in
offers Continue with Google alongside the emailed code, and says that what is on this device comes with you (#296).
Watch demo clips have clearer captions on their own lines, and After your toile shows the tick (#295).

**Release 64** (Nov 5, 2026, #289, #290, #291, #292, plus #293 merged directly): clean sleeveless armhole for every
sleeveless top and dress, a shift's hem flare follows the flare setting, seams closed in the All round drawing
(Look 06 blush shift) (#289). The other seven Watch demo clips re-recorded in the Draw clip's "just the form" look
(#290). The founding card says 250 numbered places at $35 a year (#291). Coding rules in CLAUDE.md, saved work fills
in new settings, the tester-code check fails closed, the read-out key can go in a header (#292). Leftover debug
printout removed from the drape engine (#293).

**Release 62** (Nov 4, 2026, Draw calico bundle: #280, #283, #284, #285): Draw your lines shows every garment as
calico cloth on the form, skirt and bodice too, with its darts, pleats, pockets and slits pressed in; a slanted hem
slants the way it is drawn; a collar on a drawn neckline shows (#284, rule 25). All round hangs cloth clear of the
body plumb and levels a shift's hem, plus the new Belt option **Side tie** (In testing; Look 06 unchanged until
Cat's "apply") (#280, rule 24). The Style title matches the step name and the Next button is at its real weight
(#283). Quality checks 2 to 6 run on every change and nightly: fit sweep on 300 bodies, print check, DXF round
trip, Front drawing check, screen check (#285, rules 26 to 30), with a Check a file fix.

**Release 61** (Nov 4, 2026, #279 and #282): nine overnight All round rounds. Sleeveless body cloth never meets the drape's
unseen arm (boat neck shelf gone); an unshaped top's smoothing stops at the bust; tailored jacket and coat collars eased
from their seam; godets carried as the skirt's own fullness; the full circle skirt hangs in eight flutes; tier, ruffle
and balloon bands set back on their seams; the inverted pleat drawn closed with its V; a shaped or diagonal hem stays
unlevel; the cloth beside a drawn-back jacket neckline eased. 259 of 290 options pass on their own. Handbook rules 13 and 15 to 22.
Also the pattern geometry check on every option (handbook rule 23) and the nightly Quality checks workflow (#282,
merged early by mistake, test-only).

**Release 60** (Nov 4, 2026, #278): sleeveless shoulders sit on the form in All round (the hug-the-ribs pass no
longer folds the front armhole's top up as a wing; a sleeveless top's seam is held as the dress's; a shoulder is full
from 7 cm, so the square neck too); the wrap top and wrap dress turn (each wrap front sewn as its own half with a
2.5 cm lap). 177 of 290 options pass on their own. Handbook rules 13 and 14.

**Release 59** (Nov 3, 2026, #277): dresses and tops with sleeves turn in All round. The sleeve cap is
measured round the arm (it was measured across the flat piece, so half the cap was sewn into the top of the
back armhole: square shoulders, a chest ledge); sleeved tops are held at the armhole; a dropped wrist
ruffle or tie fails the score. 172 of 290 options pass on their own (was 159). Handbook rule 12 (#276 release page).

**Release 58** (Nov 3, 2026, #275): the privacy policy and terms give "Vancouver, British Columbia, Canada" and
the email as the contact address (no street address until incorporation); the terms' age line matches the
policy at 16; effective date Nov 3. Handbook: tester codes never match the examples in the public repo (the
live codes were rotated Nov 3), address and lawyer decisions.
Release 57 (Nov 3, #273): every All round option sewn on its own in CI, Front drawing stands in for a
crashed or slow All round, nightly sweep runs options, eye-check sample tool.

**Release 56** (Nov 3, 2026, #272): Print opens on a calm "Your summary" heading, one guiding line and the
garment's name in reading type (the tab is still called Print). The Style title ("Your dress") is 36px on a
phone, 40px on a computer, so it no longer reads squished. Privacy policy wording from the security check (#271).
Release 55 (Nov 3, #264): no chapter bar under the How it works film or the Watch demo clips.

**Release 54** (Nov 2, 2026, #267): Style screen sweep (#266): views are Front, Flat and All round (no Back
view), quiet Undo, fabric shop as one list with a buy strip, "Your picks" drop-down, worded Enlarge,
Length/Width hem handles, named step backs, one font width everywhere (no narrowed headings; welcome headline rises in), and the header back arrow gone from Measure, Style and
Print (chapter names move between chapters). All round scored before it's shown, nightly sweep and
SS27 drape fixes, plus the All round eye check fixes (#263, #268). Readiness check fixes: inches height boxes, named warnings, no near-empty
PDF pages (#265). How it works films: palette card on the aqua snakeskin, Shop the fabric strip (#264).
Earlier: Release 53 (#262 palette card), Release 52 (#255 knit swatches).

Live site: https://maisontrace.co (the cloud proxy blocks it; check
https://whimsical-mooncake-2cf9a9.netlify.app, the same site). Strangers see the waitlist; testers
get in with their tester link.

## Queued for "ship" (as of Nov 6, after Release 72)

- #368 (weekly code review, Nov 16): the sign-in question is not asked again once joined work is on the device; a
  founding place needs a confirmed email; Email me the PDF rate limit. Waits on green checks and Cat's "ship".
- #259: bias slip side slit up to the hip with the zip in the right seam (needed for the fit testers' black slit
  slip skirt, fit check Nov 11), plus bias mini, open polo collar and ruffled trouser hem, all In testing. Main merged
  in Nov 6; waits on "ship".

Note: #249's SS27 cuts (oversized, peplums, plunge, gathers, drop yoke, jacket collars) went live in
Release 54 because #263 was stacked on them. Cat chose to keep them live as In testing (Nov 2); #249
was closed as shipped. Before bundling, check every PR's base branch.

## Waiting on Cat's "apply" (not built)

- Accessibility review A1 to A7, and the small-caps size (A 11px / B 12.5px / C 13.5px; Claude: C).
- Draw-in-All-round "B Pull the lines" handles (later, when Cat asks).

## How a release is done

1. Cat writes "ship" in the working thread.
2. Merge **every** green PR, not just the asking thread's: merge them into one release branch, one CI
   run, one merge to main. Close stacked PRs with a "shipped in #NN" comment.
3. Check the live build, send Cat the link (open in Safari), list any In testing items, tell the
   Demo videos thread if a visible change needs a re-record.
4. Log it in project memory's release log and update this page.

Until Nov 10 releases were bundled to save Netlify credits (3,000/month plan, about 15 credits a production
deploy). From Nov 10 they are not (see the top of this page). A PR that conflicts with main gets
no Tests run on GitHub, so merge main in first.

## Dates

- Feature freeze and fit gate: Mon Jan 25, 2027 (gate moved from Jan 18 by Cat on Dec 25, 2026; the freeze runs to the gate). Launch: Thu Mar 18, 2027 (moved from Feb 11 by Cat on Nov 25, 2026).
- Sign-in switch-on: fix week, Dec 7 to 11, 2026.
- Paid developer code review: post the job ~Nov 23, report by Dec 11.
- Re-record the How it works film and tool demos once more when the app is declared final.

## Expert standard: Release Manager

The bar: a site reliability engineer at a small, careful software company, where every release can be undone in a
minute and nothing reaches customers untested.

- **Every release is reversible:** the previous deploy is named as the rollback before shipping, and a rollback is
  practised (not only planned) once before sign-in switches on and once before payments take money.
- **Four numbers, tracked weekly** (the DORA measures, scaled down): how often we ship, how long a fix takes from
  ready to live, how many releases need a follow-up fix (goal under 1 in 7), and how long a broken live app takes to
  restore (goal under 1 hour).
- **Blameless write-up for every follow-up fix or rollback:** what happened, why the checks didn't catch it, the one
  check added. It goes in the playbook the same day.
- **Security:** before sign-in and before billing, the app is walked against the OWASP Top 10 (access control,
  injection, secrets, server limits that fail closed) and the security and privacy check is repeated; dependency
  warnings with a fix are taken within a week.
- **Live checks after every ship:** the stranger path and the tester path on phone and laptop, the crash log for
  the hour after, and Core Web Vitals not worse than before.
- **Backups prove themselves:** a backup is restored somewhere at least once a month, not only saved.

Reference works: Google, *Site Reliability Engineering* (free at sre.google, chapters on postmortem culture and
release engineering); Forsgren, Humble and Kim, *Accelerate* (the four delivery measures); OWASP Top 10 and the OWASP
Application Security Verification Standard (level 1 for a small app); web.dev Core Web Vitals; Netlify's own docs on
deploy rollbacks.

Human review, worth paying for: the paid developer code review already planned (job posted about Nov 23, report by
Dec 11 in release-state.md), focused on sign-in, server functions and billing, before payments take money.
