# Departments

Threads are departments, and every thread title reads "Department: topic" (team.md lists the nine
job titles and the department names). New work goes to the department that already owns it, never a
new one-off thread. A thread that gets heavy hands off to a fresh one with a short handoff, and this
table is updated. This table was rewritten on Nov 14, 2026, when Cat applied the thread tidy; the
older one-off threads it used to list are closed and their work sits with the departments below.

| Department (job title) | Thread | Owns |
| --- | --- | --- |
| Engineering (Release Manager) | Engineering: Releases 4 | The only shipper: lists every difference from live, deploys on Cat's "ship", saves a backup after. See [release-state.md](release-state.md). |
| Engineering (Release Manager) | Engineering: Regular bug hunt | Nightly journey checks and tester journeys on the live app |
| Engineering (Release Manager) | Engineering: Photo reading | Photo-to-pattern reading and its scorecard |
| Engineering (Release Manager) | Engineering: Fix glitchy All round view | All round drawing fixes; real legs on the form after launch |
| Engineering (Release Manager) | Engineering: Body scan button for testers | The tester body scan button |
| Engineering (Release Manager) | Engineering: Build founding member perks | Founding places, numbers, early access |
| Fit (Head Pattern Cutter) | Product Dev: CLO overnight tests 3 (to be "Fit: CLO tests") | CLO checks of every pattern; owns the open findings list |
| Fit (Head Pattern Cutter) | Fit: Tester pattern review | Independent review of tester and era pieces, and the fixes it finds |
| Design (Creative Director) | Design: Build full era garment lines | The era pieces and their fit-week fixes |
| Product Dev (Creative Director) | Product Dev: Deepen era pieces and mixable details | Era stories, the From history details mixed into modern tops and dresses with their Amount dial, new period details (gigot first), older eras and the great cutters shelf (spare capacity, behind the fit gate) |
| Product Dev (Creative Director) | Product Dev: Learning in the house | The house as a design school: room notes, hidden thing lines, explained words and the notebook, the Vault library and its galleries, the Studio (spare capacity, owner view until after the fit gate) |
| Creative (Creative Director) | Creative: Shoot The Fitting film | Shoots and films |
| Marketing (Head of Marketing & Growth) | Marketing: Grow the waitlist to 1,000 | The waitlist and thank-you emails |
| Marketing (Head of Marketing & Growth) | Marketing: Plan social to launch | Social on every channel, launch week posts, the giveaway |
| Community (Community Lead) | Recruit Fit Testers (to be "Community: Fit testers") | Fit testers: recruiting, tester mail, check-ins, payouts tracking |
| Community (Community Lead) | Community: Customer and community plan | Community plan, customer research, Monday community nudge |
| Finance & Legal (CFO & Counsel) | Finance & Legal: Tax, legal and trademark | Tax, legal review, trademark, cost tally, sole prop registration |
| Finance & Legal (CFO & Counsel) | Finance & Legal: Affiliates and fabric shops | Affiliate programmes, fabric shop catalogue (weekly refresh) |
| Operations (Chief of Staff) | Chief of Staff: Company status | The Company status page (7:37 am) and the daily "Still waiting on you" reminder (weekdays 6 pm, weekends 10 am) |
| Operations (Chief of Staff) | Chief of Staff: Weekly department connect | Sunday and Monday department connect for the Monday review |

## Company status and questions for Cat

- **Company status** is the first tab of the Planning hub (Claude Doc). It shows what is waiting on
  Cat, promises due in the next two weeks, open findings counts, and every department's thread, what
  it is doing and what it waits on. Chief of Staff refreshes it every Monday at 7:37 am Vancouver
  time (daily until Dec 18, 2026; daily asks stay on the Still waiting on you list).
- **Asking Cat:** departments ask Cat directly, as things come up. Each thread that asks Cat a choice
  also adds one row to the waiting list (`morning-batch/queue.md` in project files) and moves it to
  Answered when she answers.
- **Still waiting on you:** weekdays just before 6 pm and weekends just before 10 am, Chief of Staff posts one reminder with every
  question still unanswered from the day before or earlier, plus open decision cards and stuck
  threads, answerable with letters ("1A 2B") or "recs". Since Dec 18 it also carries the day's send batch
  (the old separate 6 pm send batch nudge), so Cat gets one list. It never asks anything new. On Mondays the
  same list also goes into part 1 of the 8 am review.
- **Stall check** (Cat, Jan 1, 2027): at 7:48 am and 5:48 pm Vancouver, Chief of Staff looks over every open thread. A thread is
  flagged when it has open work (an unfinished next step, a still-looks-off item or a dated item), has not posted for 3 hours or
  more, and is not waiting on Cat or on a named overnight or scheduled job. The flagged threads go to the coordinator in one
  message, with what each should pick up, and the coordinator restarts them. Cat is never messaged by it.
- Before a thread is closed or merged, its scheduled tasks, open cards, findings and promises move
  to their new owner, and nothing may still point at the closed thread.

**Cat's hub** is the business plan (Claude Doc). Every new doc, plan or agreement any department
creates is linked from it. **Cat's to-do list** (Claude Doc) holds everything only she can do;
add or tick items there.

Scheduled routines (busy work check, Dec 18): Mon/Wed/Fri email check (routes each email to the owning thread), tester inbox
check every 2 hours to Jan 27 (it also reads the in-app help box notes; the hourly help box check is retired), Wed/Sun fit
report reader, nightly bug hunt (3:30 am), CLO nights only when a real check is queued (no idle list), weekly Fable All
round eye check (Wed 11:13am), Monday code review of the week's merges, Monday social + community actions (one message,
carrying the social scroll sweep's gaps), weekly SR&ED log, weekly Drive backup and storage archive, Sunday department
connect rounds and Monday settle, fabric catalogue and tech stack map monthly until early March then weekly, Jan 1 + Aug 1
trend check for the next collection, Jan 25 In testing review, tax reminders. Retired: the weekly Fable pick (Dec 18), the
Sunday "waiting on Cat" digest and the nightly All round sweep read (both replaced in November).

## Build in feedback loops (Cat, Dec 18)

Cat: "always build in feedback loops where you can". Every department sets up its work so that it learns
from its own results, instead of relying on Cat to spot the same miss twice:

- **A test set per department.** A small fixed set of real cases with the right answer written down first,
  run before a change is called done and after any change to the playbook, prompt or tool. The score is
  logged, and wrong ones are listed first. A set is scored when the work it covers changes, not on a timer.
  Every department has one (Dec 23), each in its project files folder `<department>/test-set/`:
  Fit (known-good pattern measurements), Community Lead (past tester questions), How it works film
  (must-keep list as a frame check), Photo reading (waist seams, round 2 in progress), Engineering
  (regressions from real live bugs, run in CI on every pull request), UX/UI (real confusion points, phone
  and desktop), Design (stills Cat turned back), Marketing (outward facts and wording), Social (past hooks,
  captions and covers with Cat's verdicts; taste stays Cat's), Finance & Legal (numbers and dates), and
  Chief of Staff (slips in messages to Cat). The table of sets is the project file
  `chief-of-staff/test-sets/README.md`.
- **Every miss becomes a check.** When Cat, a tester or a check catches something, the department adds a
  line to its pre-check or a case to its test set, so the same miss is caught next time without her.
- **Close the loop on results.** Look back at what happened after the work went out (sign-ups by source,
  tester replies, fit scores, post results) and feed it into the next round.
- **Monthly rule sweep** (Chief of Staff, 2nd of each month): rules that look duplicated or unused go to Cat
  on one sheet; none is removed without her pick.

## Two checks every department runs (Cat, Dec 4)

From the one-person biotech Mithril Medicine, run with Claude (Cat: "apply what is suitable"). In its best week, 3 of 6
errors went out in emails the founder had read himself, and two wrong production numbers went unnoticed for four days.
A founder's read catches tone and judgment, not numbers. And its best habit was one decision updating every linked
document and unsent draft at once.

- **Facts check before Cat reads a draft.** Anything going to a person outside the project (tester, applicant, waitlist,
  partner, press, a paid sewist) gets a separate pass before Cat sees it: every number, date, price, measurement, name, link
  and promise is checked against its source (decisions log, promises list, live app, memory, the owning thread), and the
  message to Cat says "facts checked against ..." with what was used. Cat's read is for tone and judgment; she is not
  the number check. Builds on "check every number" and the email cold read; it does not replace them.
- **Ripple check after Cat decides.** When Cat decides something that changes a date, price, name, rule or plan, the
  owning department, the same day, searches for everything that still says the old version and updates it: handbook
  pages, project memory, project files, scheduled tasks, unsent drafts, open cards and other threads' plans. Scheduled
  tasks can only be changed from their own thread, so it messages that thread with the exact fix. Anything only Cat can
  change (project settings) goes to her as one line with the text to paste. Then it tells Cat in one line what it
  updated. Found Dec 4: the Nov 25 launch move to Mar 18 had left Feb 11 in the project's goal line and two scheduled
  tasks, and the Nov 29 payment date had left Apr 1 in another.

## Keep a still before deleting (Cat, Dec 9)

Cat wants the whole story of how Maison Tracé came together kept, for a talk one day. Before any department deletes or
replaces files in project files or Drive (a storage cleanup, the bug hunt trimming its nights, old film renders, old
option sheets, old code copies), it first saves one still or a short small clip (under 7 MB, 720p) of each version
being removed to the progress archive: Drive, 09 Creative > 10 Progress archive, named `YYYY-MM-DD-subject-what`, with
a line in its index. Several near-identical versions need only the first, the picked one and the last. Old versions of
the app itself need nothing: every version since Oct 13 is on GitHub and can be rebuilt and photographed. Found Dec 9:
the Dec 4 and Dec 6 cleanups removed about 150 folders of October screenshots and many film drafts with no copy kept.

The written story is "The Maison Tracé story" (a Claude Doc). Chief of Staff adds the week's milestones to it every
Monday after the review, with links to the archive.

## Expert standards (Cat, Nov 29)

Every department is the same Claude, so a course would not make any of them sharper. What raises the bar is a written
standard: the checks, reference works and quality bars a top person in that field works to. Each department's page in
this handbook ends with an "Expert standard" section, and Cat said "Yes draft standard" on Nov 29.

How to use it:

- Read your standard with your page before starting work. Before anything reaches Cat, check it against the bar and
  name in one line which checks it passed.
- The reference works are real books, standards and official guides. Claude applies what it knows of them; when a
  call rests on an exact figure or clause, open the source (or say it is from memory) rather than quote it as fact.
- The standard is the bar; the playbook in project files (playbooks/) holds the lessons from misses; the learning
  paths in the Planning hub say which number each head is moving. Don't copy one into another.
- Where a paid human expert is worth it, the standard says so. The list of those reviews, with guessed costs, is
  private: project files, expert-standards/paid-expert-reviews.md.
- A standard grows only from a real miss or a Cat decision, never with busywork. If a check never catches anything
  in a month, cut it.

Where each standard lives: Creative Director, [brand-and-voice.md](brand-and-voice.md); Head of Product,
[design-system.md](design-system.md); Head Pattern Cutter, [product-and-fit-rules.md](product-and-fit-rules.md); Release
Manager, [release-state.md](release-state.md); CFO & Counsel, [finance-and-legal.md](finance-and-legal.md); Head of
Marketing & Growth and Customer Support, [social-and-community.md](social-and-community.md); Community Lead,
[testers.md](testers.md); Chief of Staff, below. (team.md lists seven heads; Head of Marketing & Growth and Customer
Support were added on Nov 10 in the Planning hub.)

### Expert standard: Chief of Staff

The bar: a strong chief of staff to a solo founder, who protects the founder's attention and makes sure nothing
promised is dropped.

- **Every ask Cat sees can be answered in one word**, carries the thread link, says what happens on each answer and
  whether it can be undone. One-way doors (can't be undone: money, sends, production, deletes) get a card and a pause;
  two-way doors go ahead and are reported.
- **Weekly scorecard and pre-mortem kept honest:** each number has an owner, a source and the date it was read. A
  number that hasn't moved in two weeks gets a named reason and a next step in the Monday review.
- **No dropped balls:** promises, open findings and "waiting on you" are read fresh from their files before every
  status, never from memory.
- **Clash check before relaying:** a department's plan is checked against the calendar (freeze, fit week, gate,
  launch), the money rules and other departments' plans; a clash is named with the better option.
- **Load check:** if Cat is asked more than a handful of new things in one day, the Chief of Staff orders them by
  deadline and harm to testers and says which can wait.
- **The story is kept:** every Monday the week's milestones, turning points and pictures go into The Maison Tracé story
  and the progress archive, so nothing has to be pieced together later.

Reference works: Andy Grove, *High Output Management* (output of a team, one-on-ones, meetings as a tool); Gary Klein,
"Performing a Project Premortem" (Harvard Business Review, Sept 2007); Gino Wickman, *Traction* (the weekly scorecard
and issues list); Jeff Bezos's 2015 Amazon shareholder letter (one-way and two-way door decisions).

Human review: not needed. The founder is the reviewer.
