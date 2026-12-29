import { signinShown } from './cloud/flag';
// The Privacy Policy and Terms of Use shown in the app. Drafts for a lawyer to review; the source documents are
// Cat's "Maison Tracé Privacy Policy (draft)" and "Maison Tracé Terms of Use (draft)". Keep the two in step.

/** The owner's details, shown in the privacy policy and terms. Keep in step with the Claude Docs drafts. */
export const OWNER = {
  name: 'Catraoine Mary Buckley',
  address: 'Vancouver, British Columbia, Canada',
  email: 'hello@maisontrace.co',
  law: 'British Columbia and the federal laws of Canada that apply there',
  effective: '25 December 2026',
  minimumAge: '16',
  liabilityCap: 'CA$50',
  courts: 'British Columbia, sitting in Vancouver',
};

/** A paragraph (a bold lead-in before any `|`), a bullet list, or a table whose first row is the header. */
export type Block = string | string[] | { table: string[][] };
export interface Section {
  heading: string;
  body: Block[];
}
export interface LegalDoc {
  title: string;
  intro: string;
  sections: Section[];
}

const contact = `${OWNER.name}, ${OWNER.address}. Email ${OWNER.email}.`;

// Accounts (sign-in with an emailed link; see src/cloud) change where things are kept. Until they're switched on for
// everyone, the wording below follows whether this device shows sign-in, so the preview reads right too.
const ACCOUNTS = signinShown;
/** Where something is kept: on the device, and in the account once there are accounts. */
const kept = ACCOUNTS ? 'Your device, or your account if you sign in' : 'Your device';
const received = (otherwise = 'No') => (ACCOUNTS ? `Only if you sign in${otherwise === 'No' ? '' : `, or if ${otherwise}`}` : otherwise === 'No' ? 'No' : `No, unless ${otherwise}`);

export const PRIVACY: LegalDoc = {
  title: 'Privacy Policy',
  intro:
    (ACCOUNTS
      ? 'Your measurements, the people you measure for and your saved patterns stay on your own device, and in your account if you choose to sign in, so they’re there on your other devices. We receive something from you only when you sign in (your email address and the work in your account), when'
      : 'Your measurements, the people you measure for and your saved patterns stay on your own device. We receive something from you only when') +
    ' you use photo-to-pattern (we don’t keep that photo unless you choose to share it with an answer) or describe an idea in words (we don’t keep those either), choose to send us fit notes, or sign up as a fit tester, for news, or to hear when something new opens. The app also sends us a short report if it crashes, and anonymous counts of visits, with nothing that identifies you.',
  sections: [
    {
      heading: 'Who we are',
      body: [
        `Maison Tracé is a sewing pattern app run by ${OWNER.name}, ${OWNER.address} (“we”, “us”). This policy explains what happens to your information when you use the Maison Tracé website and app.`,
        `If you have a question about this policy, email ${OWNER.email}.`,
      ],
    },
    {
      heading: 'What information is involved',
      body: [
        {
          table: [
            ['What', 'Where it’s kept', 'Do we receive it?'],
            ...(ACCOUNTS
              ? [
                  ['Your email address, if you sign in', 'Our account service (Supabase), in Canada', 'Yes'],
                  ['Your name and profile picture from Google, if you continue with Google', 'Our account service (Supabase), in Canada', 'Yes'],
                ]
              : []),
            ['Your name and the names of people you measure for', kept, received()],
            ['Body measurements and units', kept, received('you send fit notes')],
            ['Saved patterns and style choices', kept, received()],
            ['Backup files you create', 'Wherever you save them', 'No'],
            ['Measure-me links between a dressmaker and a client (names, the garment and, in the reply, the measurements)', 'Inside the link, in the messages you send it in', 'No'],
            ['PDFs, tech packs and DXF files you export or share', 'Your device, or the app you share them to', 'No'],
            ['An email address you type so we can send you a pattern PDF, and that PDF', 'Passed to Resend to send that one email, then not kept by us', 'Yes, once'],
            [
              'Fit notes you choose to send (pattern style, fit answers, your notes and the measurements the pattern was drafted from, with no name)',
              'Our server (Netlify)',
              'Only if you tick “Send these notes to Maison Tracé”',
            ],
            ['Photos you choose for photo-to-pattern, and words you type to describe an idea', 'Sent for reading, then discarded (unless you share a photo with a “Not quite” answer, below)', 'Yes, briefly'],
            [
              'Your answer to “Did we read it right?” (yes or not quite, what was off, any note you write, and the style as read and as drafted, with no name)',
              'Our server (Netlify)',
              'Only if you tap Yes or Send',
            ],
            ['A photo you choose to share with a “Not quite” answer', 'Our server (Netlify), deleted after 90 days', 'Only if you tick “Share this photo with Maison Tracé”'],
            ['Your IP address and basic request details', 'Our hosting provider’s logs', 'Yes, as part of serving the site'],
            [
              'Crash reports (the error, the screen you were on, the app version, your browser’s name and version, and the time; never measurements, names or photos)',
              'Our server (Netlify)',
              'Yes, if something goes wrong',
            ],
            [
              'Notes you send from Help & feedback (what you write, a screenshot if you add one, your email if you give it for a reply, whether you’re a fit tester, the screen you came from, the app version and your browser’s name and version)',
              'Our server (Netlify)',
              'Only if you tap Send',
            ],
            [
              'Anonymous daily counts (visits, and how many visits reached measuring, styling, printing or photo-to-pattern, for each garment)',
              'Our server, as daily totals only',
              'Yes, added to the day’s totals',
            ],
            ['Your name, email, what you’d like to sew and a rough size range, if you sign up as a fit tester', 'Our server (Netlify)', 'Only if you sign up'],
            ['Your email, and the link you arrived by (such as an Instagram link), if you join the waitlist or sign up for news; on the waitlist, also the language you sew in (kept on our server only)', 'Our server (Netlify) and our newsletter service (Kit)', 'Only if you sign up'],
            ['Your email, what you asked to hear about, and the pattern on screen or the city you picked, if you ask to hear when something opens (such as printing by post, a founding place, Atelier Nights tickets or early access for brands)', 'Our server (Netlify)', 'Only if you sign up'],
            ['Your Founding Atelier number and whether you were a fit tester, filed under a scrambled code made from your email (not the email itself), if you are one of the first 250 members', 'Our server (Netlify)', 'Only if you join the waitlist or test for us'],
            ['A scrambled code made from your IP address', 'Our photo, answer, fit-note and sign-up and founding-check counters, for one day', 'Yes'],
          ],
        },
        ACCOUNTS
          ? 'Your device, and your account.|The app saves your details in your browser’s storage so they’re there next time. They leave your device only if you export, share or back them up yourself, or sign in. Clearing your browser data, or uninstalling the app, deletes the copy on that device.'
          : 'Your device.|The app saves your details in your browser’s storage so they’re there next time. They never leave your device unless you export, share or back them up yourself. Clearing your browser data, or uninstalling the app, deletes them.',
        ...(ACCOUNTS
          ? [
              'Signing in.|There’s no password: you give us your email address and we send you a link with a code, or you continue with Google, which tells us your email address, name and profile picture (nothing else from your Google account). Once signed in, your name, the people you measure for, their measurements, your saved patterns and your fit notes are kept in your account as well as on your device, so they’re there when you sign in on another device, and each change is saved as you make it. Your account is held by Supabase in Canada, locked so that only you can read it. Signing out keeps the copy on your device; Delete my account, in Your account, removes your email address and everything in the account at once.',
            ]
          : []),
        `Measurements are personal.|Body measurements can be sensitive, which is one reason we keep them on your device${ACCOUNTS ? ', and send them nowhere but your own account' : ''}. If you enter measurements for someone else, please make sure they’re happy for you to do so.`,
        'Measure-me links.|A dressmaker can send a client a link to measure themselves, and the client sends the numbers back in a reply link. Everything travels inside the link, after the “#”, a part of a web address that browsers never send to a server, so we don’t receive or store it. The link is only as private as the message it’s sent in, and anyone who has it can read it, so send it only to the person it’s for.',
        'Fit notes.|When you note how a pattern fitted, you can choose to send those notes to us. We receive the pattern’s style, your answers, any notes you write and the measurements it was drafted from. We don’t receive your name or the name of the person it was made for, so please leave names out of your notes. We use fit notes only to improve how our patterns fit. We count how many you send each day under the same scrambled code as photo readings, so the service can’t be flooded, and we don’t store your IP address with the notes.',
        'Notes from Help & feedback.|If you send us a note, we receive what you wrote, the screenshot if you added one, the screen you came from, the app version and your browser’s name and version. If you give your email for a reply, we use it only to answer that note. If you’re a fit tester, the note says so, so we can answer testers first; it never carries your tester code. We don’t store your IP address with it. Please leave out anything private you don’t want us to see, in the note and the screenshot.',
        'Crash reports.|If the app hits an error, it sends us a short report so we can fix it: the error message and where in the app’s code it happened, the screen you were on, the app version, your browser’s name and version (such as “Safari 17 on iOS”), and the time. Before it’s stored, we remove numbers from the error message, and email addresses, file data and web address details from the whole report. It never includes your measurements, names, patterns or photos, and we don’t store your IP address with it. The same error is reported once, and no more than five a visit.',
        'Visit counts.|To see whether the app is working for people, we count visits and how many visits reached each step (measuring, choosing a style, printing or saving the PDF, and using photo-to-pattern), for each garment. Each count is added straight into a total for the day. There’s no cookie, no ID and no IP address stored, so the totals can’t be traced back to you or linked between visits. The counts are sent once, when you leave or switch away from the app. If your browser sends a “Do Not Track” or “Global Privacy Control” signal, we don’t count your visit at all.',
        'Emailing a PDF.|If you tap Email me the files, we send your pattern and its instructions, as PDFs, to the address you type, from hello@maisontrace.co, through our email service Resend. We use that address only to send that one email. We do not store it, log it or add it to any mailing list. To stop misuse, we count PDFs emailed each day under a scrambled code (a one-way hash), the same way we count photo readings; that count does not contain your address. Resend keeps a short delivery record (address, time, delivered or not) under its own privacy terms.',
        'Fit testers and news.|If you sign up as a fit tester, we keep your name, email, what you’d like to sew and the size range you give (if any), and use them only to invite you to test new patterns. If you join the waitlist or sign up for news, we keep your email and the link you arrived by, and use them only to send Maison Tracé news and tell you when it opens. On the waitlist we also keep the language you sew in, to decide which language the app speaks next and to tell you when it does. If you joined through a friend’s link, we note whose link it was, so they can get their free year for bringing friends, and we delete that note once those free years have been given. Your own link carries a scrambled code made from your email, not your email or any other details about you. Our newsletter service, Kit, holds that list and sends those emails. If you ask to hear when something opens, we keep your email, what you asked about (such as whether you’d like deadstock cloth cut for you) and the pattern you were looking at (or, for Atelier Nights, the city you picked), and use them only to tell you when it opens. If cutting opens, your pattern file and posting address will go only to the cutting studio you choose, and we’ll ask you before anything is sent. If you ask about Tracé Engine for brands, we use your email only to get in touch about early access. We count sign-ups under the same scrambled code as photo readings, so the form can’t be flooded.',
        'What we don’t do.|We don’t use cookies, advertising, tracking or outside analytics tools, and we don’t sell or share your information for marketing. Crash reports, counts and sign-ups go to our own server, and waitlist and news sign-ups also go to our newsletter service. The app’s typefaces are built in, so your browser doesn’t contact a font service.',
        'Shop links.|Some Buy buttons, such as those for Mood Fabrics, go through an affiliate network (Awin) on their way to the shop, so we earn a small commission if you buy, at no extra cost to you. When you tap one, Awin and the shop may set their own cookies in your browser to record the sale, under their own privacy policies. The app itself sets none, and nothing is sent until you tap.',
      ],
    },
    {
      heading: 'Photo-to-pattern and the companies we work with',
      body: [
        'How a photo is read.|When you choose a photo, the app shrinks it on your device and sends it to our server. Our server passes it to Claude, an AI model made by Anthropic, which describes the garment’s style (fit, shape, length, fullness, neckline, sleeves and details). We send back the style and the photo is discarded. If you ask the app to check its drawing against your photo, the photo and the app’s drawing are sent once more, in the same way. We don’t store your photo unless you choose to share it with a “Not quite” answer (below), and we never send your measurements or name with it.',
        'Describing an idea in words.|If you type what you’d like to make instead of choosing a photo, the words you type are sent to our server and on to Claude in the same way, and aren’t stored. Please don’t put your name or anyone else’s in them.',
        'Describing your toile in words.|If you type what you see when you try on your toile, the words you type and which garment it is are sent to our server and on to Claude in the same way, so it can pick the matching problems from the fitting list. They aren’t stored, and we never send your measurements or name with them.',
        'Fit tester photos.|If you are a fit tester and email us photos of your toile on, we may send them to Claude in the same way, so it can point out where the toile pulls, gapes or hangs unevenly and we look at those first. Fit is still judged by a person. Your photos are kept only in our private files, never shared under this, and never sent with your name. If you would rather they weren’t read this way, tell us at hello@maisontrace.co and we’ll check yours by hand.',
        'Did we read it right?|After a photo is read, the app asks whether it read it right. If you tap Yes, or tap Not quite and Send, we receive your answer, what you said was off, any note you write, and the style as it was read and as you drafted it. We don’t receive your name or measurements, so please leave names out of your note. Your photo is only sent with the answer if you tick “Share this photo with Maison Tracé”; then it’s kept privately on our server, seen only by us, used only to check and improve how photos are read, and deleted after 90 days. We count answers each day under the same scrambled code as photo readings, so the service can’t be flooded, and we don’t store your IP address with them.',
        'Please only use photos you have the right to use. If a person appears in the photo, make sure they’re happy for it to be used this way. A garment laid flat works too.',
        'Daily photo limits.|Each visitor gets a set number of photo readings a day. To count them we turn your IP address into a scrambled code (a one-way hash) and keep a tally for that day. We don’t store the address itself.',
        {
          table: [
            ['Company', 'What it does', 'What it sees'],
            ['Anthropic', 'Reads the style from your photo, or from the words you type to describe an idea, and picks the fitting problems that match the words you type about your toile', 'The photo (and, for a drawing check, the app’s drawing), or your typed description'],
            [
              'Netlify',
              'Hosts the site and runs our server code, including the daily counters, and stores fit notes, answers to “Did we read it right?” and photos shared with them, Help & feedback notes, crash reports, daily visit totals and sign-ups',
              'Your IP address, request details, the photo in transit, fit notes, answers to “Did we read it right?” and any photo you share with one, Help & feedback notes and sign-ups you send, and crash reports',
            ],
            ['Kit', 'Keeps the waitlist and news list and sends those emails', 'Your email, the link you arrived by, and whether you open the emails'],
            ...(ACCOUNTS
              ? [
                  ['Supabase', 'Keeps accounts: who has signed in, and the work kept in each account. Its servers for us are in Canada', 'Your email address and, once you sign in, your name, people, measurements, saved patterns and fit notes'],
                  ['Google', 'Confirms who you are, only if you choose Continue with Google', 'That you signed in to Maison Tracé with your Google account'],
                ]
              : []),
            ['Resend', `Sends the pattern PDFs you ask us to email${ACCOUNTS ? ', and the sign-in emails' : ''}`, `The email address you type, the PDF, and the time it was sent${ACCOUNTS ? '; for sign-in, your email address and the time each sign-in email was sent' : ''}`],
            ['Awin', 'Tracks shop sales that start from a Buy button, so the shop pays our commission', 'That you tapped Buy, and what you bought at the shop'],
          ],
        },
        `Anthropic handles photos and typed descriptions under its commercial terms for businesses using its API, which say it doesn’t train its models on that data; it may hold what we send for a short time under those terms, for safety checks, before deleting it. ${ACCOUNTS ? 'Apart from Supabase, which holds your account in Canada, these companies are based in the United States, so your photo, request details and sign-in emails may be processed there.' : 'These companies are based in the United States, so your photo and request details may be processed there.'}`,
        'We may also share information if the law requires it, or with a buyer if the business is ever sold, under this same policy.',
      ],
    },
    {
      heading: 'How long we keep things, and your choices',
      body: [
        [
          'On your device: until you delete it. You can remove people and patterns in Your account, or clear everything by clearing your browser data for this site.',
          ...(ACCOUNTS ? ['In your account: until you delete it. Removing a person or pattern removes it from your account too, and Delete my account in Your account removes your email address and everything in the account at once.'] : []),
          'Photos: not kept by us once the style has been read, unless you share one with a “Not quite” answer; that photo is deleted after 90 days.',
          'Answers to “Did we read it right?”: kept while we use them to improve how photos are read. They carry no name.',
          'Fit notes you send: kept while we use them to improve our patterns. Because they carry no name, we can’t match them to you later unless you tell us roughly when you sent one and what it said.',
          'Daily counters: one tally per day, keyed by the scrambled code.',
          'Notes from Help & feedback: kept while we work on what they raise, then deleted.',
          'Crash reports: kept while we work on the problems they show, then deleted.',
          'Daily visit totals: kept as totals. They hold nothing about any one person.',
          'Fit tester, news and “tell me when it opens” sign-ups: until you ask us to remove you, or we stop fit testing, sending news, or plan not to open what you asked about. Every news email will say how to stop them.',
          'Hosting logs: kept by Netlify for its standard period.',
        ],
        `${ACCOUNTS ? 'Unless you sign in, or signed up as a fit tester or for news, we usually hold nothing we can look up about you. If you sign in, you can see everything in your account in the app and delete it yourself at any time.' : 'Because almost everything stays on your device, we usually hold nothing we can look up about you, unless you signed up as a fit tester or for news.'} You can still contact us at ${OWNER.email} to ask what we hold, to correct it or to delete it. Depending on where you live (for example the UK, the EU, Canada or California), you may have further rights, including the right to complain to your local data protection authority.`,
      ],
    },
    {
      heading: 'Children, changes and contact',
      body: [
        `Children.|Maison Tracé is made for adults. Its measurement guide covers adult sizes only, and it isn’t directed at children under ${OWNER.minimumAge}. A parent or guardian may enter a child’s measurements on their own device.`,
        ACCOUNTS
          ? 'Coming later.|When we add paid plans, we’ll collect new information (payment details, through a payment provider, which we never see ourselves). We’ll update this policy before that happens and tell you in the app.'
          : 'Coming later.|When we add sign-in, saving to the cloud or paid plans, we’ll collect new information (such as an account email address, and payment details through a payment provider). We’ll update this policy before that happens and tell you in the app.',
        'Changes.|If we change this policy, we’ll update the date below and, for important changes, let you know in the app.',
        `Contact.|${contact}`,
      ],
    },
  ],
};

export const TERMS: LegalDoc = {
  title: 'Terms of Use',
  intro: 'These terms set out how you can use Maison Tracé and what we can and can’t promise. Please read them alongside our Privacy Policy.',
  sections: [
    {
      heading: 'Agreeing to these terms',
      body: [
        `These terms are an agreement between you and ${OWNER.name} (“we”, “us”), which runs Maison Tracé. By using the Maison Tracé website or app, you agree to them. If you don’t agree, please don’t use it.`,
        `Who can use it.|You must be ${OWNER.minimumAge} or older. If you’re under the age of majority where you live, you should have a parent or guardian’s permission.`,
        'Using it as a guest.|You can measure, draft, preview and export patterns without an account. Your details are saved on your device only, as our Privacy Policy explains. You’re responsible for keeping your own backups. If you clear your browser or lose your device, we can’t recover your measurements or patterns.',
        ACCOUNTS
          ? 'Your account.|If you sign in, your work is also kept in your account. There’s no password: anyone who can read your email can sign in as you, so keep your email account safe. You’re responsible for what happens under your account. You can sign out on any device, and delete your account and everything in it from Your account at any time.'
          : 'Accounts later.|When sign-in arrives, you’ll be responsible for keeping your login safe and for what happens under your account. We’ll update these terms before then.',
      ],
    },
    {
      heading: 'Free and paid plans',
      body: [
        'Maison Tracé is free to use today. Some features have fair-use limits, such as a set number of photo readings per person per day, and photo reading may pause when the whole service reaches its daily limit.',
        'We plan to offer a paid plan later with extras such as more garments, more saved people and more export formats. Before you’re ever charged, we’ll show you the price, what’s included, how billing and renewal work, and how to cancel, and you’ll need to agree to it. Paid plans will have their own billing terms.',
        'We may change or remove free features, but we’ll try to give notice of significant changes.',
      ],
    },
    {
      heading: 'Patterns, fit and sewing',
      body: [
        'Fit depends on your measurements.|Patterns are drafted from the measurements you enter. Small measuring errors can change the fit, so we always recommend making a test garment (a toile or muslin) in inexpensive fabric before cutting good fabric.',
        'Print and check scale.|Print at 100% (actual size) and measure the 10 cm test square before cutting. If you use a projector, calibrate it to the test square first.',
        'Photo readings are suggestions.|Photo-to-pattern uses AI to suggest the closest style. It can be wrong, especially with length, so check the style choices before you draft. A photo sets the style, never the size.',
        'The pattern check.|The app runs automatic checks on each pattern (seams matching, curves blending, darts trued). These help catch drafting errors but don’t guarantee a perfect result.',
        'Sewing safely.|Sewing involves sharp tools, irons and machines. Follow your equipment’s safety instructions. Our sewing steps are general guidance, not professional instruction.',
        'Maker pack for dressmakers and factories.|The tech pack and DXF files are provided to help a professional make your garment. Whoever makes it should review the pattern, measurements and construction notes, and make and fit a sample before cutting production fabric. We aren’t a party to any agreement between you and a dressmaker or factory, and we aren’t responsible for their work, pricing, materials or delivery. DXF files may open differently in different CAD programs, so check pieces against the PDF and the measurement table.',
        'Deadstock cloth and cutting (not open yet).|Deadstock lengths are limited and cut to order, so cut cloth can’t be returned, and colours can look different on screen. If you ask a cutting studio to cut your pieces, check your pattern and measurements first: the studio cuts exactly what the pattern shows. Signing up to hear when these open doesn’t reserve cloth or commit you to buy.',
        'Fabric from partner shops.|Buy buttons take you to the shop’s own site. You buy from the shop, under its prices, delivery and returns, and we aren’t a party to that sale. We may earn a commission when you buy, at no extra cost to you.',
        'Friend rewards.|If three friends join the waitlist through your link and confirm their email, you get your first year of Premium free when paid plans start. Each friend must be a different real person, and links you use yourself don’t count. It’s one free year per person, it has no cash value and it can’t be transferred. We may change or end this offer at any time, but a free year you’ve already earned will still be given. We may withhold it if links are misused.',
      ],
    },
    {
      heading: 'Your content, our content and fair use',
      body: [
        'What’s yours.|Your measurements, photos and pattern names belong to you. When you send a photo for reading, you give us permission to process it only to read its style. You confirm you have the right to use that photo.',
        `What’s ours.|The app, its design, drafting methods, software, sewing steps and brand belong to ${OWNER.name}.`,
        'Using your patterns.|Each pattern you make is drafted for you. You may print it, sew from it, share it with a dressmaker or factory to make garments for you, and sell garments you make from it. You may not resell, share publicly or distribute the pattern files themselves, or present them as your own pattern product.',
        'Please don’t:',
        [
          'copy, reverse-engineer or resell the app or its drafting engine',
          'try to get around photo limits or overload the service',
          'upload photos that are unlawful, or that show someone without their permission',
          'use the app to break the law or anyone else’s rights, including copying another designer’s protected design for sale',
        ],
        `If you believe content in Maison Tracé infringes your rights, contact ${OWNER.email}.`,
      ],
    },
    {
      heading: 'Our promises, their limits, and the legal bits',
      body: [
        'No guarantee of fit or availability.|We work hard to make accurate patterns, but Maison Tracé is provided “as is”. We don’t promise that every pattern will fit perfectly, that the app will always be available, or that it will be free of errors.',
        `Limit of our responsibility.|As far as the law allows, we aren’t responsible for indirect losses, or for the cost of fabric, notions, sewing time or production runs, including work done by a dressmaker or factory. If we are found responsible, our total liability is limited to what you paid us in the 12 months before the claim, or ${OWNER.liabilityCap} if you paid nothing. Nothing in these terms limits rights you have by law as a consumer that can’t be excluded.`,
        `Stopping use.|You can stop using Maison Tracé at any time and delete your data by clearing it from your device${ACCOUNTS ? ' and deleting your account in Your account' : ''}. We may suspend access to features such as photo reading if these terms are broken.`,
        'Changes to these terms.|We may update these terms. We’ll change the date below and tell you in the app about important changes. Continuing to use the app after that means you accept the new terms.',
        `Governing law.|These terms are governed by the laws of ${OWNER.law}, and disputes go to the courts of ${OWNER.courts}, unless the law where you live gives you the right to bring a claim there.`,
        `Contact.|${contact}`,
      ],
    },
  ],
};

/** maisontrace.co/privacy and /terms (a trailing slash allowed): the page they open, so each has its own web address. */
export function legalPath(path: string): 'privacy' | 'terms' | undefined {
  const page = path.replace(/\/+$/, '').toLowerCase();
  return page === '/privacy' ? 'privacy' : page === '/terms' ? 'terms' : undefined;
}
