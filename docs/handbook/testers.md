# Testers (Product Dev: Sewist Fit Testing)

Full plan: "Sewist fit test plan" Claude Doc, linked from the business plan (Appendix A).
Tester names, emails and codes live there and in Cat's Gmail, never in this repo.
- **Tester codes must never match anything in this repo** (Nov 3, 2026). The example codes in the code and
  tests (TOILE-ONE, toile-two) were once also the real ones; anyone reading the public code had them. Real codes
  are made up fresh, live only in Netlify's TESTER_CODES and in tester emails, and are rotated if they ever
  appear in a commit, screenshot or post.

## Dates (moved Oct 22)

| When | What |
| --- | --- |
| Oct 22 to Sun Nov 8 | Early round: a handful of skilled sewists (Evan's seamstresses, Cat's friends and family), each sews a skirt or bodice toile |
| Nov 4 (opens) to Nov 8 | Tester call for the full round; sign-up asks "Have you sewn a jacket or coat?" |
| Nov 9 to 13 | Fixes from the early round |
| Nov 13 | Full-round invites |
| Nov 16 to Dec 6 | Full round: accept 24 so 20 finish, spread over six hip bands; each tester sews a dress, skirt or top of their choice; the call shows two example SS27 looks, a dress and a skirt with a top, and testers can change the length or style (Cat, Nov 1); plus one tester sews a boxy dress (Cat, Oct 30: Boxy launches untagged) |
| Dec 7 to 11 | Fix week (sign-in switches on) |
| Jan 4 to 24 | Round 2 (forms and photos due Sun Jan 24, as the invites say) |
| **Mon Jan 25, 2027** | **Fit gate** (moved from Jan 18 by Cat on Dec 25, so it falls after the round 2 photos are due): 20 sewists have sewn a toile; scored per piece across the five tester pieces (Blush Shift, Ice Peplum Top, Black Pleated Skirt, Chocolate Barrel Trouser, Black Vest). A piece launches only if its own average fit score is 4 of 5 or better; the rest stay In testing (Cat, Nov 16), and testing carries on past the gate: there is no stop rule (Cat, Dec 11) |
| Tue Mar 16, 2027 | Early access for founding members and testers |
| Thu Mar 18, 2027 | Launch (moved from Feb 11 by Cat on Nov 25, 2026); testers' free year of Premium runs to Mar 18, 2028 |

## Recruiting (Nov 1)

The Oct 31 carousel got no applicants: brand-new accounts, no garment shown, email-to-apply. The plan is the
"Fit testers: why nobody applied, and the plan" Claude Doc: the call leads with the looks turning in All round,
applications go through a 2-minute Google Form (script in the shared fit-test folder), and most testers come from
direct asks (early testers bring a friend, Facebook pattern-tester groups, DMs, Vancouver fashion schools), with
paid sewists as the backstop if fewer than 16 good applicants by Nov 8.

## How it runs

- Testers use their tester link (the site otherwise shows the waitlist). Measurements stay on the
  device they were typed on; "Send to another device" moves them to a computer to print.
- Reports come through the branded Google Form; photos by email. Anything else in the app (stuck, broken, confusing) goes
  through Help & feedback at the foot of Your account; notes appear in the report read-out beside the crash reports. Social-share consent is asked:
  face fine / hands only / no. With testers Cat hasn't met, keep the photo ask soft and optional.
- **Thank-you:** home sewists a $20 voucher (+ Premium for a year + credit); pros $80 flat (plus
  copy-shop print cost); jacket/coat testers in the full round a $30 voucher.
- **Wed + Sun** a scheduled reader checks the form sheet and tester mail, updates the tracker,
  drafts replies (drafts only) and posts a ~5-line summary in the Sewist Fit Testing thread.
- Replies often come by text, not email: ask Cat before calling someone unconfirmed.
- Show Cat every draft before sending. Any email with a link stays a draft for Cat, who pastes the
  clean link herself (see [Working with Cat](working-with-cat.md), "Links in emails").
- A paid pattern-cutter review (a Vancouver studio) checked the bodice and skirt drafting (Nov 9); its three fixes
  are rule 58 in [Product and fit rules](product-and-fit-rules.md).

## Fewer, better tester emails (Nov 18)

Cat: "We want to minimize the emails to testers", then "use sensible reasoning, not extreme swings". Before emailing
testers, ask whether it can be avoided: a quick app fix (make the app match an email already sent), or waiting for an
email that is already planned. If testers really need to know, or an email would genuinely help them, send it, only to
the testers it affects, short and warm. First use: the pattern PDF was changed to match the "You're in" email
(pattern code at the top of page 1, test square on page 2) instead of emailing every tester a correction.

## Tester emails with links (Nov 19)

The Gmail connector turns every link it is given into a google.com/url redirect, and testers saw those links as
blank (two invites, Nov 19). Cat: "figure out how to just put the links in properly yourself". So tester emails with
links go out through the app's own email service instead (`netlify/functions/tester-mail.mts`), from
hello@maisontrace.co, with the links exactly as written. Each email goes to one tester only, links may point only to
maisontrace.co and our Google forms, every email is copied to Cat's inbox and replies go to her, and a reply carries the
tester's Message-ID so it stays in her conversation. Up to 25 a day. It needs a key that lives only in Netlify and with
the Community Lead thread, never in the repo. Tester emails link to the fit form as maisontrace.co/fit-form: emails
carrying the Google Form's own address never reached Gmail (Nov 19 tests), while maisontrace.co links arrived. Emails without links can still go from Gmail. The send word rules don't
change: nothing goes to a tester without Cat's OK on the exact text.



Wrong print scale (measure the 10 cm square), Letter vs A4, phone-only testers (use Send link and a
copy shop), opening the site without their link, switching devices, self-measuring errors, the
bodice's estimated upper-body measurements, stretchy toile fabric, forgetting the form or photos.

## Readiness checks

- **Nov 2 (before the full round):** the stranger path walked on the live site for four bodies across the hip
  grid on phone and computer, with 48 PDFs read page by page. Patterns true to scale, every seam walked,
  pages line up. Three fixes on #265 (inches height boxes, named warnings, near-empty pages). The walk
  scripts and PDF checker live in the project folder under readiness-check/spec so the run can be repeated
  after each fix week. A large body's dress is 34 Letter pages: point big-size testers at the free A0 file and a copy shop.

## Expert standard: Community Lead

The bar: the tester coordinator at a respected independent sewing pattern company, whose testers finish, feel looked
after and come back for the next pattern.

- **A clear tester call and brief:** what to sew, by when, in what fabric, what to send back, what they get, and what
  happens to their photos, all on one page before they say yes.
- **Questions that don't lead:** the fit form asks what happened ("Where did it pull?", "What did you change?"), not
  what we hope ("Did it fit well?"), and never asks people to predict what they would pay. Scores use one fixed scale
  with words for each point, the same in every round, so the Jan 25 gate compares like with like.
- **Testers kept going:** a check-in before anyone falls behind, replies within a day, dropouts counted with a reason,
  and every tester thanked personally when the round ends with what changed because of them.
- **Fairness and care:** thank-yous paid on time and logged; content used only with a signed agreement and the
  consent level they picked; people Cat hasn't met get a soft, optional photo ask.
- **The group as a whole:** the six hip bands and a range of skills are kept in the tester mix, and a gap is named
  early with a plan to fill it.
- **Writing that needs no second email:** every email, DM and comment reply to testers, applicants, the waitlist and
  the community follows the email and community writing playbook (`playbooks/email-and-community-writing.md` in
  project files, Dec 16): the answer or ask in the first two or three lines, a subject that says what's inside, one
  job per email, short sentences and numbered steps checked on the live app, specific thanks, mistakes owned with
  the fix, Cat's house rules (warm, "I" not "we", no colons, no defending the design, never describing a body,
  never claiming something untrue), and its pre-send check run on every draft before Cat sees it. Group emails
  are judged by replies and clicks, not opens, and every commercial email meets CASL (consent, sender details,
  working unsubscribe).
- **Writing test set (Dec 18):** 22 past tester questions with what a good reply must contain and avoid, scored by a
  fixed routine (`email-standard/test-set/` in project files). It runs after any change to the writing playbook or
  the email standard; a lower score means something broke, even if the drafts look fine.

Reference works: Rob Fitzpatrick, *The Mom Test* (asking about what people did, not what they would do); Bailey
Richardson, Kevin Huynh and Kai Elmer Sotto, *Get Together* (building a group people want to stay in); Jono Bacon,
*People Powered* (running a community with measurable goals); the tester calls and tester terms that established
indie pattern companies publish, as examples of norms (read, never copied). For writing: GOV.UK content design
guidance (user needs, plain English, most important first); Nielsen Norman Group's email newsletter and subject line
studies; the Plain English Campaign and *Oxford Guide to Plain English* (sentence length); Mailchimp's content style
guide (voice and tone); Lewicki, Polin and Lount's 2016 apology study (own it and offer repair); Richard Millington's
FeverBee community guidance; CRTC's CASL guidance and Google's email sender guidelines.

Human review: not needed. A few testers asked at the end of the round what would have made it easier is the review.
