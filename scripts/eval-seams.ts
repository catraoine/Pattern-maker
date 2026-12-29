// Waist seam check (Cat, Dec 18: the film's python shift was drafted with a waist seam it doesn't have). Reads each dress
// photo in evals/seams/cases.json, drafts it as the app would, and scores whether the pattern has a waist seam where the
// photo does. Writes evals/seams/results/report.md and score.json. Run it before any change to the reader ships, and a
// change that scores lower is held back:
//
//   SEAM_TESTER_CODE=... npm run eval:seams -- --site https://whimsical-mooncake-2cf9a9.netlify.app
//
// The tester code only goes in a request header and is never written anywhere. Each reading is saved, so --rescore
// scores again after a drafting change without paying for new readings, and --fresh reads every photo again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { choicesFor, seamUnsure } from '../src/photo/garments';
import { isDress } from '../src/garments';
import type { PhotoReading, PhotoResponse } from '../src/photo/types';

interface SeamCase {
  id: string;
  photo: string;
  /** Where the photo came from, its licence and author, for the credit. */
  source: string;
  license: string;
  author: string;
  /** The right answer: a seam joining bodice and skirt (at any height), none, or can't tell from the photo. Blank until answered. */
  seam: 'seam' | 'none' | 'cant_tell' | '';
  /** Who wrote the answer, and why, in a few words. */
  answeredBy: 'cat' | 'claude' | '';
  why?: string;
  /** Someone looked and the photo passes UPLOAD_RULE. Cat found the first set odd (Dec 22): runway, museum and dress-up shots are not what testers send, so they say little about real readings. */
  looksLikeUpload: boolean;
}

// What a photo must look like to join the set: what testers actually send.
const UPLOAD_RULE = 'one person wearing the dress, full length or nearly, everyday clothes at home or outdoors in plain light; no runway, museum, mannequin, costume, styled shoot or computer-made picture';

const DIR = 'evals/seams';
const SAVED = join(DIR, 'results', 'readings.json');
const MEDIA: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const args = process.argv.slice(2);
const site = args.includes('--site') ? args[args.indexOf('--site') + 1] : undefined;
const rescore = args.includes('--rescore');
// Read again only these photos (--only a,b): the reader allows a few reads a day, so a prompt change is checked on the
// photos it is about first.
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : undefined;
const fresh = args.includes('--fresh');

async function read(file: string): Promise<PhotoResponse> {
  if (!site) throw new Error('Give --site, or --rescore to score the saved readings.');
  const code = process.env.SEAM_TESTER_CODE;
  const res = await fetch(new URL('/.netlify/functions/analyze-photo', site), {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(code ? { 'x-tester-code': code } : {}) },
    body: JSON.stringify({ image: readFileSync(file).toString('base64'), mediaType: MEDIA[extname(file).toLowerCase()] ?? '' }),
  });
  return (await res.json()) as PhotoResponse;
}

/** What the reader itself said about the seam, before the app drafts anything: the app can add a seam the reader didn't
 *  see (a button front, Dec 23) or hide one it missed (a wrap dress, which the app always seams), so both are scored. */
function said(r: PhotoReading): 'seam' | 'none' {
  const t = r.top;
  return t && (t.waistSeamAt === 'none' || (!!t.dressCut && t.dressCut !== 'seam')) ? 'none' : 'seam';
}

/** What the app drafts from a reading: a waist seam, or a dress cut in one. Not a dress at all counts as wrong. */
function drafted(r: PhotoReading): 'seam' | 'none' | 'not a dress' {
  const c = choicesFor(r, 'dress');
  return !isDress(c) ? 'not a dress' : c.skirt.noSeam ? 'none' : 'seam';
}

async function main() {
  const { cases } = JSON.parse(readFileSync(join(DIR, 'cases.json'), 'utf8')) as { cases: SeamCase[] };
  const odd = cases.filter((c) => c.looksLikeUpload !== true).map((c) => c.id);
  if (odd.length) throw new Error(`Not checked against the upload rule (${UPLOAD_RULE}): ${odd.join(', ')}`);
  const saved: Record<string, PhotoResponse> = existsSync(SAVED) ? JSON.parse(readFileSync(SAVED, 'utf8')) : {};
  // Readings of photos that left the set would otherwise linger in the saved file.
  for (const id of Object.keys(saved)) if (!cases.some((c) => c.id === id)) delete saved[id];
  for (const c of cases) {
    const file = join(DIR, 'photos', c.photo);
    if (rescore || !existsSync(file) || (only ? !only.includes(c.id) : saved[c.id]?.ok && !fresh)) continue;
    saved[c.id] = await read(file);
    console.log(c.id, saved[c.id].ok ? 'read' : `error: ${(saved[c.id] as { error: string }).error}`);
  }
  mkdirSync(join(DIR, 'results'), { recursive: true });
  writeFileSync(SAVED, JSON.stringify(saved, null, 2));

  const rows = cases.map((c) => {
    const r = saved[c.id];
    const got = r?.ok ? drafted(r.reading) : r ? `error: ${(r as { error: string }).error}` : 'not read';
    const scored = !!r?.ok && (c.seam === 'seam' || c.seam === 'none');
    return { id: c.id, photo: c.photo, readAs: r?.ok ? r.reading.garment : '', answer: c.seam, answeredBy: c.answeredBy, why: c.why ?? '', got, unsure: r?.ok ? seamUnsure(r.reading) : false, scored, right: scored && got === c.seam, readerRight: scored && r?.ok ? said(r.reading) === c.seam : false };
  });
  const scored = rows.filter((x) => x.scored);
  const right = scored.filter((x) => x.right).length;
  const readerRight = scored.filter((x) => x.readerRight).length;
  writeFileSync(join(DIR, 'results', 'score.json'), JSON.stringify({ right, readerRight, of: scored.length, rows }, null, 2));
  const word = (s: string) => ({ seam: 'Waist seam', none: 'No waist seam', cant_tell: "Can't tell", '': 'Not answered' })[s] ?? s;
  const report = [
    '# Waist seam check',
    '',
    `**${right} of ${scored.length} right as drafted; the reader itself ${readerRight} of ${scored.length}.** Wrong ones first. Read as is the garment the reader named; a dress read as something else is drafted as a dress here, as the sewist would from "Not quite". A best guess is a reading whose seam answers disagreed, so the app marks it for the sewist to check.`,
    '',
    '| Photo | Right answer | By | Read as | Drafted as a dress | Best guess | Right? | Reader right? |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...[...rows].sort((a, b) => Number(a.right) - Number(b.right) || Number(a.readerRight) - Number(b.readerRight) || Number(b.scored) - Number(a.scored)).map((x) => `| ${x.id} | ${word(x.answer)} | ${x.answeredBy} | ${x.readAs} | ${word(x.got)} | ${x.unsure ? 'yes' : ''} | ${x.scored ? (x.right ? 'yes' : '**no**') : 'not scored'} | ${x.scored ? (x.readerRight ? 'yes' : '**no**') : ''} |`),
    '',
  ].join('\n');
  writeFileSync(join(DIR, 'results', 'report.md'), report);
  console.log(report);
}

main();
