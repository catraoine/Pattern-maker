// Writes the welcome back letters for round 2 testers into the live site's 'welcome-letters' store (Netlify Blobs), for
// netlify/functions/welcome-letter.mts to serve. Owner only: run on your own computer, never in the app or a build.
//
//   NETLIFY_SITE_ID=... NETLIFY_AUTH_TOKEN=... npx vite-node scripts/write-welcome-letters.ts /path/outside/repo/letters.json
//
// The file is a list of letters: [{ "first": "...", "paragraphs": ["...", "..."], "signoff": "With thanks,\n..." }].
// A letter with no "id" gets a new random one, written back into the file, so running it again updates the same letters
// instead of making new links. Each letter's link is printed at the end. Add --check to only check the file.
// The letters are private: the file must sit outside this repo (the script refuses one inside it), and the site ID and
// token come from the environment, never the command line or the file.
import { randomBytes } from 'node:crypto';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStore } from '@netlify/blobs';
import { cleanLetter, isLetterId, type Letter } from '../src/welcomeLetter';

type Entry = Partial<Letter> & { id?: string };

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Give the letters file: npx vite-node scripts/write-welcome-letters.ts /path/to/letters.json [--check]');
  process.exit(1);
}

// Refuse a file inside the repo, where it could be committed and published with the code.
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const where = realpathSync(resolve(file));
const fromRepo = relative(realpathSync(repo), where);
// Outside only when the path climbs out of the repo: a folder inside it named "..letters" doesn't count.
if (!(fromRepo === '..' || fromRepo.startsWith(`..${sep}`) || isAbsolute(fromRepo))) {
  console.error('The letters file is inside the repo, which is public. Move it outside the repo and run this again.');
  process.exit(1);
}

const entries = JSON.parse(readFileSync(where, 'utf8')) as Entry[];
if (!Array.isArray(entries)) {
  console.error('The file should hold a list of letters: [{ "first": ..., "paragraphs": [...], "signoff": ... }].');
  process.exit(1);
}

// 18 random bytes make 24 base64url characters: 144 bits, far past guessing.
const newId = () => randomBytes(18).toString('base64url');

const ready: { id: string; letter: Letter }[] = [];
let wrong = 0;
const seen = new Set<string>();
entries.forEach((e, i) => {
  const letter = cleanLetter(e);
  if (!letter) {
    console.error(`Letter ${i + 1} is missing its name, paragraphs or sign-off, or is too long (name 40, 6 paragraphs of 700, sign-off 80 characters).`);
    wrong++;
    return;
  }
  if (e.id !== undefined && !isLetterId(e.id)) {
    console.error(`Letter ${i + 1} has an id that isn't a long random one. Take the id out and a new one is made.`);
    wrong++;
    return;
  }
  const id = e.id ?? newId();
  if (seen.has(id)) {
    console.error(`Letter ${i + 1} has the same id as another letter.`);
    wrong++;
    return;
  }
  seen.add(id);
  e.id = id;
  ready.push({ id, letter });
});
if (wrong) process.exit(1);
if (checkOnly) {
  console.log(`${ready.length} letters are ready. Nothing was written.`);
  process.exit(0);
}

const siteID = process.env.NETLIFY_SITE_ID;
const token = process.env.NETLIFY_AUTH_TOKEN;
if (!siteID || !token) {
  console.error('Set NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN first (Netlify: Site configuration > Site ID; User settings > Applications > Personal access tokens).');
  process.exit(1);
}

// The ids go back into the file before anything is written, so a link sent out always matches the file.
writeFileSync(where, `${JSON.stringify(entries, null, 2)}\n`);
const store = getStore({ name: 'welcome-letters', siteID, token });
for (const { id, letter } of ready) await store.setJSON(id, letter);

const site = process.env.SITE_URL ?? 'https://maisontrace.co';
console.log(`Wrote ${ready.length} letters. Each tester's link (put the tester code in place of CODE):`);
for (const { id, letter } of ready) console.log(`${letter.first}: ${site}/?tester=CODE#letter=${id}`);
