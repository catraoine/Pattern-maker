// Pattern PDFs: tiled for home printing or a copy shop, or one true-size page for a projector.
// Kept separate so pdf-lib only loads when someone downloads.
import {
  PDFDocument,
  PDFFont,
  LineCapStyle,
  PDFPage,
  clip,
  concatTransformationMatrix,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  setCharacterSpacing,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import * as fontData from './fontData';
import type { Unit } from '../measurements';
import { inCm, inInches } from '../units';
import { type Lay, hideSqFt, layWords } from './layplan';
import { needs } from './needList';
import type { Flat } from './flat';
import { DIAGRAMS, type Diagram, DiagramId, keyFor } from './diagrams';
import { STITCH, shadeOf, sideFills } from './diagramColour';
import { guideDrawings, stepFrames } from './stepFrames';
import { stepLines } from './stepLines';
import { P } from './geometry';
import { CODE_CARD_BOTTOM, Face, TITLE_BLOCK_RIGHT, OVERLAP, PAGE_MARGIN, Paper, type Prim, STYLES, Sheet, grownWords, joinMarks, madeForWords, pageName, pageSize, textCorners, tileGrid, usedTiles } from './export';

// The page footer sits inside the 1 cm margin: closer to the edge most home printers cannot print, and some
// drivers then offer to shrink the page, which breaks the scale.
const FOOTER_Y = 1.05;
// How far above the page margin the footer's cleared band reaches: the 7 pt capitals and a little air. The print
// check leaves the last 3.5 mm of each page out when it matches a page with its neighbour (FOOT in printCheck.ts), so
// the band stays a little inside that.
const FOOTER_H = 0.32;
import type { SewingGuide } from './instructions';
import type { Check, FinishedRow } from './qc';
import type { DraftPoint } from './piece';

const CM = 72 / 2.54; // PDF points per cm

type Fonts = Record<Face, PDFFont>;

function bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The Contour Line typefaces: Chakra Petch for labels, Instrument Sans for text. */
async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  doc.registerFontkit(fontkit);
  const [label, body, bodyMedium] = await Promise.all(
    [fontData.label, fontData.body, fontData.bodyMedium].map((f) => doc.embedFont(bytes(f), { subset: true })),
  );
  return { label, body, bodyMedium };
}

// Set for the document being written when the sewist works in inches; every string drawn is rewritten on its way out.
let inchMode = false;
const worded = (text: string) => (inchMode ? inInches(text) : inCm(text));

// Instrument Sans (the text face) has no fraction characters, so inch lengths like "21⅝ in" printed as "21[] in" in
// every inch tester's PDF (Nov 17). Write them the way pattern envelopes do: "21-5/8 in". With a space, this face sets
// "1 1/4 yd" so tight it reads as "11/4 yd"; the hyphen also keeps the two on one line. Every face is written this way,
// not only the one lacking the characters: "21-7/8 in" in a step sat beside "¾ in" and "2⅜ yd" in the labels' face,
// two ways of writing an inch on one page (pretend tester, Nov 18).
const FRACTIONS: Record<string, string> = { '⅛': '1/8', '¼': '1/4', '⅜': '3/8', '½': '1/2', '⅝': '5/8', '¾': '3/4', '⅞': '7/8' };
function printable(text: string): string {
  return text.replace(/(\d?)([⅛¼⅜½⅝¾⅞])/g, (_m, d: string, f: string) => `${d}${d ? '-' : ''}${FRACTIONS[f]}`);
}

/** Text with letter spacing. `x` is the left edge, or the centre when `centre` is set. */
/** The space between entries of a drawing's key in the booklet. */
const KEY_GAP = 14;

function drawText(
  page: PDFPage,
  text: string,
  o: { x: number; y: number; size: number; font: PDFFont; grey?: number; tracking?: number; rotate?: number; centre?: boolean; worded?: boolean },
) {
  // Wrapped lines come already in the sewist's unit: rewriting them again turned "exactly 10 cm (3.94 in)" into
  // "exactly 10 cm (3.94 in) (3.94 in)" in the inch booklet.
  text = printable(o.worded ? text : worded(text));
  const cs = (o.tracking ?? 0) * o.size;
  const width = o.font.widthOfTextAtSize(text, o.size) + cs * Math.max(0, text.length - 1);
  const shift = o.centre ? width / 2 : 0;
  const rad = ((o.rotate ?? 0) * Math.PI) / 180;
  if (cs) page.pushOperators(setCharacterSpacing(cs));
  const g = o.grey ?? 0;
  page.drawText(text, {
    // Rotation is clockwise in sheet space, which is counter-clockwise flipped in PDF space.
    x: o.x - shift * Math.cos(rad),
    y: o.y + shift * Math.sin(rad),
    size: o.size,
    font: o.font,
    color: rgb(g, g, g),
    rotate: degrees(-(o.rotate ?? 0)),
  });
  if (cs) page.pushOperators(setCharacterSpacing(0));
  return width;
}

/**
 * Draw the part of the sheet from (ox, oy) cm onward, with that point landing at (left, top) cm on
 * the page. `ink` maps a grey level to the printed one (inverted on a black projector page).
 */
function drawSheet(
  page: PDFPage,
  sheet: Sheet,
  fonts: Fonts,
  view: { ox: number; oy: number; w: number; h: number; left: number; top: number; ph: number },
  ink: (grey: number) => number = (g) => g,
  thin = 1,
  /** The page's own colour, for the patch under a piece's words: white paper, or a projector page's black. */
  paper = 1,
  /** A projector page. Every word is at full strength: the grey ones (FOLD LINE on a waistband) faded into the cloth
   *  (wide leg tester, Dec 6). Lines are black and at least 1 mm: a projector's pixel is about 1 mm on the
   *  cloth, so a grey dash 0.1 mm wide showed faint (FK walk; Cat picked bolder, Dec 7). */
  projector = false,
) {
  const { ox, oy, w, h, left, top, ph } = view;
  // The lines first and the words over them, so a word's patch of paper (below) can clear the lines it crosses.
  const ordered = [...sheet.prims.filter((pr) => pr.kind === 'poly'), ...sheet.prims.filter((pr) => pr.kind === 'text')];
  for (const pr of ordered) {
    if (pr.kind === 'poly') {
      const st = STYLES[pr.style];
      // Skip shapes entirely outside this view.
      const xs = pr.pts.map((q) => q.x);
      const ys = pr.pts.map((q) => q.y);
      if (Math.max(...xs) < ox || Math.min(...xs) > ox + w || Math.max(...ys) < oy || Math.min(...ys) > oy + h) continue;
      const d =
        pr.pts.map((q, i) => `${i ? 'L' : 'M'}${(q.x * CM).toFixed(2)} ${(q.y * CM).toFixed(2)}`).join(' ') + (pr.closed ? ' Z' : '');
      const g = ink(projector ? 0 : st.grey);
      page.drawSvgPath(d, {
        x: (left - ox) * CM,
        y: (ph - top + oy) * CM,
        borderColor: rgb(g, g, g),
        borderWidth: projector ? Math.max(st.width * CM * thin, PROJECTOR_LINE) : st.width * CM * thin,
        borderDashArray: st.dash ? st.dash.map((v) => v * CM) : undefined,
      });
    } else {
      // Skip words entirely outside this view, by where the words reach, not where they start: a label running up a
      // piece or a wide name block anchored off this page can still cross onto it. Culled by its anchor alone, it was
      // left off one page and printed on the next, so the words were cut where the two pages overlap.
      const font = fonts[pr.face ?? 'body'];
      const size = pr.size * CM * 0.85;
      const own = inchMode && pr.inch !== undefined;
      const shown = printable(own ? pr.inch! : worded(pr.text));
      const width = (font.widthOfTextAtSize(shown, size) + (pr.tracking ?? 0) * size * Math.max(0, shown.length - 1)) / CM;
      const rad = (pr.rotate * Math.PI) / 180;
      const u = { x: Math.cos(rad), y: Math.sin(rad) };
      const from = pr.anchor === 'middle' ? width / 2 : 0;
      const ends = [-from, width - from].map((k) => ({ x: pr.at.x + u.x * k, y: pr.at.y + u.y * k }));
      const pad = pr.size + 0.5;
      if (
        Math.max(...ends.map((q) => q.x)) + pad < ox ||
        Math.min(...ends.map((q) => q.x)) - pad > ox + w ||
        Math.max(...ends.map((q) => q.y)) + pad < oy ||
        Math.min(...ends.map((q) => q.y)) - pad > oy + h
      )
        continue;
      const at = (q: P) => ({ x: (q.x - ox + left) * CM, y: (ph - top - (q.y - oy)) * CM });
      // A piece's words sit on a patch of paper, so a line under them stops short of the word instead of running through
      // it: the Black Pleated Skirt's pleat lines ran through its name and piece line, too close together for the name to
      // sit between them (EV walk, Dec 1). Just round the letters (from a little below the baseline to the top of the
      // capitals), so lines beside a word are untouched.
      if (pr.piece !== undefined) {
        const n = { x: -u.y, y: u.x };
        const pad = 0.12;
        const along = [-from - pad, width - from + pad];
        const across = [pr.size * 0.1, -pr.size * 0.74];
        const box = [along[0], along[1], along[1], along[0]].map((k, i) => at({ x: pr.at.x + u.x * k + n.x * across[i < 2 ? 0 : 1], y: pr.at.y + u.y * k + n.y * across[i < 2 ? 0 : 1] }));
        page.drawSvgPath(box.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)} ${(-q.y).toFixed(2)}`).join(' ') + ' Z', { x: 0, y: 0, color: rgb(paper, paper, paper) });
      }
      drawText(page, own ? pr.inch! : pr.text, {
        worded: own,
        ...at(pr.at),
        size,
        font,
        grey: ink(projector ? 0 : (pr.grey ?? 0)),
        tracking: pr.tracking,
        rotate: pr.rotate,
        centre: pr.anchor === 'middle',
      });
    }
  }
}

/** A technical flat at scale `k` (points per cm), its top left at (x0, y0), with FRONT and BACK under each view. */
function drawFlat(page: PDFPage, f: Flat, x0: number, y0: number, k: number, fonts: Fonts, line = 1) {
  const path = (pts: P[], close = false) => pts.map((q, i) => `${i ? 'L' : 'M'}${(q.x * k).toFixed(2)} ${(q.y * k).toFixed(2)}`).join(' ') + (close ? ' Z' : '');
  for (const v of f.views) {
    for (const sh of v.shapes) page.drawSvgPath(path(sh, true), { x: x0, y: y0, borderColor: rgb(0, 0, 0), borderWidth: 0.8 * line });
    for (const l of v.lines)
      page.drawSvgPath(path(l.pts), {
        x: x0,
        y: y0,
        borderColor: rgb(0, 0, 0),
        borderWidth: (l.kind === 'zip' ? 1 : l.kind === 'stitch' ? 0.35 : 0.5) * line,
        borderDashArray: l.kind === 'stitch' ? [1.4, 1] : undefined,
      });
    const xs = v.shapes[0].map((q) => q.x);
    drawText(page, v.label, { x: x0 + ((Math.min(...xs) + Math.max(...xs)) / 2) * k, y: y0 - f.height * k - 14, size: 7, font: fonts.label, tracking: 0.2, grey: 0.4, centre: true });
  }
}

/** The cover's name: as large as fits the frame on up to two lines, from 54 pt down to 20. A long name that two lines
 *  can't hold even at 20 pt (the Ice Peplum's and the Barrel Trouser's ran off the page; fit tester walk, Nov 14)
 *  takes as many lines as it needs. */
export function coverTitle(title: string, width: number, widthOf: (line: string, size: number) => number): { size: number; lines: string[] } {
  const name = title.toUpperCase();
  const words = name.split(' ');
  let size = 54;
  let lines = [name];
  const fits = (ls: string[], sz: number) => ls.every((l) => widthOf(l, sz) <= width);
  for (; size > 20; size -= 2) {
    if (fits([name], size)) break;
    const cut = words.findIndex((_, i) => i > 0 && fits([words.slice(0, i).join(' '), words.slice(i).join(' ')], size));
    if (cut > 0) {
      lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
      break;
    }
  }
  if (!fits(lines, size)) {
    lines = [];
    for (const w of words) {
      const last = lines.length ? `${lines[lines.length - 1]} ${w}` : w;
      if (lines.length && fits([last], size)) lines[lines.length - 1] = last;
      else lines.push(w);
    }
  }
  return { size, lines };
}

/**
 * The envelope cover, page 1 (Cat's pick with D1, 2026-10-18): the house name, the flat large, and the
 * garment's name set big at the foot, framed like the front of a designer's pattern envelope.
 */
function addCoverPage(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', title: string, s: Summary & { flat: Flat }, name?: string) {
  const [pw, ph] = (paper === 'a4' ? [21.0, 29.7] : [21.59, 27.94]).map((v) => v * CM);
  const page = doc.insertPage(0, [pw, ph]);
  const m = 1.5 * CM;
  const pad = 1.2 * CM;
  page.drawRectangle({ x: m, y: m, width: pw - 2 * m, height: ph - 2 * m, borderColor: rgb(0, 0, 0), borderWidth: 0.8 });
  const left = m + pad;
  const right = pw - m - pad;
  const width = right - left;
  const top = ph - m - pad;
  drawText(page, 'MAISON TRACÉ', { x: left, y: top - 8, size: 9, font: fonts.label, tracking: 0.3 });
  const mark = (s.edition ?? s.date ?? '').toUpperCase();
  if (mark) {
    const w = fonts.label.widthOfTextAtSize(mark, 8) + 0.3 * 8 * (mark.length - 1);
    drawText(page, mark, { x: right - w, y: top - 8, size: 8, font: fonts.label, tracking: 0.3, grey: 0.4 });
  }

  // The name at the foot, as large as fits the frame.
  const { size, lines } = coverTitle(name ?? title, width, (l, sz) => fonts.bodyMedium.widthOfTextAtSize(l, sz));
  const foot = m + pad + 8;
  const who = [s.madeFor && `DRAFTED TO ${s.madeFor === 'Me' ? 'YOU' : s.madeFor.toUpperCase()}`, s.lays?.[0] && !s.lays[0].hide ? `${s.lays[0].metres} M OF ${s.lays[0].width} CM FABRIC` : undefined]
    .filter(Boolean)
    .join('   ·   ');
  if (who) drawText(page, who, { x: left, y: foot, size: 8, font: fonts.label, tracking: 0.3, grey: 0.4 });
  let y = foot + 22;
  for (const l of [...lines].reverse()) {
    drawText(page, l, { x: left, y, size, font: fonts.bodyMedium, tracking: -0.01 });
    y += size * 0.98;
  }
  // A look's description goes over its name, small, so what was picked is still said.
  // On as many lines as it needs: a long one ran off the page's right edge (the Leopard Shirt Dress, EP walk, Nov 29).
  if (name) {
    for (const l of wrapText(title[0].toUpperCase() + title.slice(1), 9, fonts.body, width).reverse()) {
      drawText(page, l, { x: left, y: y + 4, size: 9, font: fonts.body, grey: 0.35 });
      y += 11.5;
    }
    y += 2.5;
  }
  if (s.credit) drawText(page, s.credit, { x: left, y: y + 4, size: 9, font: fonts.body, grey: 0.35 });

  // The flat fills the space between, centred.
  const f = s.flat;
  const roomTop = top - 40;
  const roomBottom = y + 40;
  const k = Math.min(width / f.width, (roomTop - roomBottom - 24) / f.height);
  const x0 = left + (width - f.width * k) / 2;
  const y0 = roomTop - (roomTop - roomBottom - 24 - f.height * k) / 2;
  drawFlat(page, f, x0, y0, k, fonts, 1.3);
}

/** Everything printed after the pattern pages. */
interface PdfExtras {
  title: string;
  /** The collection look's name while the pattern is still that look ("Black Pleated Skirt"): the cover and the summary
   *  lead with it, the description under it. Only page 1 of the pattern said it, and testers know their piece by it
   *  (pretend tester, Nov 18). */
  name?: string;
  /** The sewist's unit: with `in`, every length in the PDF's text is written in inches. */
  unit?: Unit;
  guide?: SewingGuide;
  summary?: Summary;
  /** Which file (Cat, Nov 15: the pattern is what you print, the instructions are a booklet of their own): `pattern` is
   *  only the pages that tape together, `booklet` is the cover, summary, page map, layouts and steps. Left out, one file holds all. */
  part?: 'pattern' | 'booklet';
  /** The garment's colour, for the sewing drawings' right side (Cat's colour by side, Dec 5), as on screen. */
  colour?: string;
}

interface HandPiece {
  piece: string;
  frame: P[][];
  outline: P[];
  lines: P[][];
  points: DraftPoint[];
}

interface Summary {
  rows: FinishedRow[];
  checks: Check[];
  madeFor?: string;
  date?: string;
  /** A numbered drop's copy, and an Archive cut's credit line (see SheetInfo). */
  edition?: string;
  credit?: string;
  /** The pattern code (patternCode.ts). */
  code?: string;
  /** The atelier view: each piece's numbered drafting points and how they were found. */
  drafting?: { piece: string; points: DraftPoint[] }[];
  /** The draft-it-by-hand guide: each piece's frame, outline and numbered points, to redraw it on paper. */
  byHand?: HandPiece[];
  /** Cutting layouts, one for each fabric. */
  lays?: Lay[];
  /** The technical flat, front and back. */
  flat?: Flat;
  /** The maker's own fabric, line by line. */
  fabric?: string[];
}

type Side = 'left' | 'right' | 'above' | 'below';

/** How far a taping label keeps from a piece's words, in cm, besides its own room round its letters. */
const WORDS_ROOM = 0.3;

/** Whether any pattern line or word crosses a box given in page points: a joining mark's label is kept off them. */
function inkInBox(sheet: Sheet, view: { ox: number; oy: number; left: number; top: number; ph: number }, b: { x: number; y: number; w: number; h: number }) {
  // Page points to sheet cm (the inverse of drawSheet's placing).
  const x0 = b.x / CM - view.left + view.ox;
  const x1 = (b.x + b.w) / CM - view.left + view.ox;
  const y0 = view.ph - view.top + view.oy - (b.y + b.h) / CM;
  const y1 = view.ph - view.top + view.oy - b.y / CM;
  const inside = (q: P) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1;
  // A segment crosses the box if an end is inside or it crosses one of the box's sides.
  const cross = (a: P, c: P) => {
    if (inside(a) || inside(c)) return true;
    if (Math.max(a.x, c.x) < x0 || Math.min(a.x, c.x) > x1 || Math.max(a.y, c.y) < y0 || Math.min(a.y, c.y) > y1) return false;
    const side = (p: P) => (c.x - a.x) * (p.y - a.y) - (c.y - a.y) * (p.x - a.x);
    const corners = [side({ x: x0, y: y0 }), side({ x: x1, y: y0 }), side({ x: x0, y: y1 }), side({ x: x1, y: y1 })];
    return Math.min(...corners) <= 0 && Math.max(...corners) >= 0;
  };
  // A piece's words keep a wider berth than its lines: "UNDER C5" fitted, with its 2.5 pt, into the gap between the
  // Chocolate Barrel front's name and its PIECE 2 OF 11 line, and read as part of the block (FL walk, Dec 8).
  const room = WORDS_ROOM;
  const inWords = (q: P) => q.x >= x0 - room && q.x <= x1 + room && q.y >= y0 - room && q.y <= y1 + room;
  const crossWords = (a: P, c: P) => {
    if (inWords(a) || inWords(c)) return true;
    const [X0, X1, Y0, Y1] = [x0 - room, x1 + room, y0 - room, y1 + room];
    if (Math.max(a.x, c.x) < X0 || Math.min(a.x, c.x) > X1 || Math.max(a.y, c.y) < Y0 || Math.min(a.y, c.y) > Y1) return false;
    const side = (p: P) => (c.x - a.x) * (p.y - a.y) - (c.y - a.y) * (p.x - a.x);
    const corners = [side({ x: X0, y: Y0 }), side({ x: X1, y: Y0 }), side({ x: X0, y: Y1 }), side({ x: X1, y: Y1 })];
    return Math.min(...corners) <= 0 && Math.max(...corners) >= 0;
  };
  for (const pr of sheet.prims) {
    if (pr.kind === 'poly') {
      const pts = pr.closed ? [...pr.pts, pr.pts[0]] : pr.pts;
      for (let i = 1; i < pts.length; i++) if (cross(pts[i - 1], pts[i])) return true;
    } else if (pr.text && pr.size) {
      // The whole of a word, not only where it starts: "OVER D8" sat on a GRAIN whose start was off the box (DS walk,
      // Nov 21).
      const cs = textCorners(pr);
      if (cs.some((q, i) => (pr.piece !== undefined ? crossWords : cross)(q, cs[(i + 1) % 4]))) return true;
      // Or the box wholly inside a big word.
      const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
      const sides = cs.map((q, i) => { const r = cs[(i + 1) % 4]; return (r.x - q.x) * (mid.y - q.y) - (r.y - q.y) * (mid.x - q.x); });
      if (sides.every((v) => v >= 0) || sides.every((v) => v <= 0)) return true;
    }
  }
  return false;
}

/** The room a taping label keeps clear of the pattern's lines, in page points: its capitals and 2.5 pt round them. With
 *  1 pt either side, "UNDER B6" and "OVER A5" passed as clear while touching a solid cutting line (release walk, Dec 5). */
export const labelRoom = (at: { x: number; y: number }, w: number, size: number) => ({ x: at.x - 2.5, y: at.y - 2.5, w: w + 5, h: 0.72 * size + 5 });

/**
 * Diamonds that meet across a taped join: one half on each page once the top sheet is trimmed. The label tries
 * three places on its `side` in turn and takes the first clear of the pattern's lines: "OVER A1" printed across a cutting line
 * was hard to read (pretend tester, Nov 20). Where none is clear it takes the first, with a thin white edge round the
 * letters so they still read.
 */
function diamond(page: PDFPage, x: number, y: number, label: string, side: Side, font: PDFFont, inkClear: (b: { x: number; y: number; w: number; h: number }) => boolean, size = 9, placed: { x: number; y: number; w: number; h: number }[] = []) {
  // Clear of the page's other taping words too: slid in from a left-edge diamond, "OVER A6" printed across "UNDER B7",
  // slid up from the diamond below (FL walk, Dec 8).
  const meets = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clear = (b: { x: number; y: number; w: number; h: number }) => !placed.some((q) => meets(q, b)) && inkClear(b);
  // Larger with its words: three testers found the diamonds too small to pair up when taping (Dec 5).
  const r = (size >= 12 ? 0.6 : 0.5) * CM;
  page.drawSvgPath(`M0 ${-r} L${r} 0 L0 ${r} L${-r} 0 Z`, { x, y, borderColor: rgb(0, 0, 0), borderWidth: 0.6, color: rgb(0.85, 0.85, 0.85) });
  const w = font.widthOfTextAtSize(label, size);
  // Beside the diamond, then beside its upper or lower half (or left or right half).
  const k = r * 0.6;
  const places: Record<Side, { x: number; y: number }[]> = {
    left: [{ x: x - r - 3 - w, y: y - size / 3 }, { x: x - k - 3 - w, y: y + k + 2 }, { x: x - k - 3 - w, y: y - k - 2 - size }],
    right: [{ x: x + r + 3, y: y - size / 3 }, { x: x + k + 3, y: y + k + 2 }, { x: x + k + 3, y: y - k - 2 - size }],
    above: [{ x: x - w / 2, y: y + r + 3 }, { x: x - k - 3 - w, y: y + k + 2 }, { x: x + k + 3, y: y + k + 2 }],
    below: [{ x: x - w / 2, y: y - r - 3 - size }, { x: x - k - 3 - w, y: y - k - 2 - size }, { x: x + k + 3, y: y - k - 2 - size }],
  };
  // Only places within the band either side of the diamond that the print check leaves out (1.3 cm): beside a diamond
  // on a top or bottom edge, "UNDER B1" reached past it, words printed on one page and not the other.
  const along = side === 'above' || side === 'below';
  const inBand = (at: { x: number; y: number }) => (along ? Math.max(Math.abs(at.x - x), Math.abs(at.x + w - x)) : Math.max(Math.abs(at.y - y), Math.abs(at.y + size - y))) <= 1.25 * CM;
  // Then the first place slid a little along the edge each way, and then one step farther from the edge too: a cutting
  // line crossing the edge beside the diamond ran through "UNDER B1" in all three (DR walk, Nov 20). Across the pieces,
  // this left about one label in 25 with no clear place, from one in 7.
  const first = places[side][0];
  const away = { above: [0, size + 3], below: [0, -size - 3], right: [0.5 * CM, 0], left: [-0.5 * CM, 0] }[side];
  const slide = (far: number, d: number) => ({ x: first.x + far * away[0] + (along ? d * CM : 0), y: first.y + far * away[1] + (along ? 0 : d * CM) });
  const shifts = [0.25, -0.25, 0.5, -0.5, 0.75, -0.75];
  // Two steps farther too: with room round its letters, "UNDER B6" beside a slanting cutting line found no place one step
  // out (release walk, Dec 5).
  // And on out to 3 cm, before printing over anything: a piece's information running down the page beside the diamond
  // filled the first two steps, and "OVER E4" printed on its MADE FOR YOU line (FJ walk, Dec 7).
  const slid = [...shifts.map((d) => slide(0, d)), ...[1, 2, 3, 4, 5, 6].flatMap((far) => [0, ...shifts].map((d) => slide(far, d)))];
  const tries = [...places[side], ...slid].filter((at, i) => i === 0 || inBand(at));
  // Clear with room round the letters if it can be; if not, at least not crossed (its letters' own box).
  const free = tries.find((at) => clear(labelRoom(at, w, size))) ?? tries.find((at) => clear({ x: at.x - 1, y: at.y - 2, w: w + 2, h: size + 2 }));
  const at = free ?? tries[0];
  // The edge twice as wide as it was, so the line stops well short of the letters ("UNDER B1" still read as crossed,
  // DS walk, Nov 21).
  const halo = [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7]].flatMap(([dx, dy]) => [0.7, 1.4].map((r) => [dx * r, dy * r]));
  if (!free) for (const [dx, dy] of halo) page.drawText(label, { x: at.x + dx, y: at.y + dy, size, font, color: rgb(1, 1, 1) });
  page.drawText(label, { ...at, size, font, color: rgb(0, 0, 0) });
  placed.push(labelRoom(at, w, size));
}

/**
 * "CUT" and a small pair of scissors in the margin beside a cut line, a few times along it and clear of the diamonds:
 * the margin is cut away with the strip, so the words go with it. `at` is the cut line's x (left edge) or y (top edge),
 * `span` the line's extent, `marks` the diamonds' places along it.
 */
function cutWords(page: PDFPage, font: PDFFont, side: 'left' | 'top', at: number, span: [number, number], marks: number[]) {
  // 8 pt, up from 6: the words were too small to notice (pretend tester, Nov 20).
  const size = 8;
  const words = 'CUT ON THE SOLID LINE';
  const w = font.widthOfTextAtSize(words, size) + 0.15 * size * (words.length - 1) + 14;
  const grey = rgb(0.3, 0.3, 0.3);
  for (const f of [0.15, 0.5, 0.85]) {
    const mid = span[0] + (span[1] - span[0]) * f;
    if (marks.some((m) => Math.abs(m - mid) < w / 2 + 1.5 * CM)) continue;
    if (side === 'left') {
      // Read down the edge (turned a quarter clockwise), the scissors at its head pointing along the line. Started from
      // the middle's lower end, the words ran down past it and off the page's foot.
      const x = at - (OVERLAP / 2 + 0.3) * CM; // the left margin: 0.3 cm outside the print area's edge
      scissors(page, x + 2.5, mid + w / 2 - 1, -90, grey);
      drawText(page, words, { x: x - size / 3, y: mid + w / 2 - 14, size, font, tracking: 0.15, rotate: 90 });
    } else {
      const y = at + (OVERLAP / 2 + 0.3) * CM; // the top margin: 0.3 cm above the print area's edge, half the overlap above the line
      scissors(page, mid - w / 2 + 5, y + 2.5, 0, grey);
      drawText(page, words, { x: mid - w / 2 + 14, y, size, font, tracking: 0.15 });
    }
  }
}

/** A small pair of scissors, about 10 pt long, its blades pointing along `angle` (degrees, 0 = to the right). */
function scissors(page: PDFPage, x: number, y: number, angle: number, color: ReturnType<typeof rgb>) {
  const t = (angle * Math.PI) / 180;
  const at = (u: number, v: number) => ({ x: x + u * Math.cos(t) - v * Math.sin(t), y: y + u * Math.sin(t) + v * Math.cos(t) });
  for (const v of [-1.8, 1.8]) page.drawCircle({ ...at(0, v), size: 1.5, borderColor: color, borderWidth: 0.6 });
  page.drawLine({ start: at(1.4, -1.3), end: at(9, 1.2), thickness: 0.6, color });
  page.drawLine({ start: at(1.4, 1.3), end: at(9, -1.2), thickness: 0.6, color });
}

/** How many pages a finished PDF holds (cover, tiles and guide pages together), for the print screen's note. */
export async function pdfPageCount(bytes: Uint8Array): Promise<number> {
  return (await PDFDocument.load(bytes)).getPageCount();
}

/** Tile the sheet onto printer pages with trim guides, matching diamonds and page names. */
export async function toTiledPdf(sheet: Sheet, paper: Paper, extras?: PdfExtras): Promise<Uint8Array> {
  const [pw, ph] = pageSize(sheet, paper);
  const tw = pw - 2 * PAGE_MARGIN;
  const th = ph - 2 * PAGE_MARGIN;
  const stepX = tw - OVERLAP;
  const stepY = th - OVERLAP;
  const { rows, cols } = tileGrid(sheet, paper);
  inchMode = extras?.unit === 'in';
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  // In the sewist's unit, like everything else in the file: an inch file's title said "91 cm" (pretend tester, Nov 18).
  const docTitle = extras && `Maison Tracé: ${extras.name ?? extras.title}${extras.part === 'booklet' ? ' (instructions)' : ''}`;
  doc.setTitle(docTitle ? (inchMode ? inInches(docTitle) : docTitle) : 'Maison Tracé pattern');
  const tiles = extras?.part !== 'booklet';
  const book = extras?.part !== 'pattern';
  // The top and left pages of a join are trimmed halfway across the overlap.
  const trim = OVERLAP / 2;

  const used = usedTiles(sheet, paper);
  // A copy-shop sheet is spread out on the floor and read from standing, not held like a home page.
  const big = paper === 'a0';
  // On home paper too, a size up from 7 pt: the third tester to say the diamonds were too small taped Letter pages (Dec 5).
  const mark = big ? 14 : 9;
  const has = (r: number, c: number) => !!used[r]?.[c];
  const total = used.flat().filter(Boolean).length;
  let number = 0;
  for (let r = 0; r < (tiles ? rows : 0); r++) {
    for (let c = 0; c < cols; c++) {
      if (!has(r, c)) continue;
      number++;
      const page = doc.addPage([pw * CM, ph * CM]);
      const ox = c * stepX;
      const oy = r * stepY;
      const name = pageName(r, c);

      // A large, faint page name underneath, so pages can be sorted at a glance.
      // On page 1 it goes in the space below the code card: across the middle it printed over "CHECK THE TEST SQUARE
      // FIRST" (pretend tester, Nov 20).
      // On A0 too, larger: a copy-shop sheet said its name only in the small print at its foot, so the diamonds' "OVER A1"
      // named a sheet the sewist couldn't find, and the labels read as not matching (barrel trouser tester, Dec 4).
      const nameSize = big ? 280 : 90;
      const below = PAGE_MARGIN + CODE_CARD_BOTTOM - oy;
      // Every page the title block crosses, not page 1 alone: on Letter in inches, page A2's name sat across the foot of
      // the test square (pretend tester FP walk, Dec 9).
      const underBlock = r === 0 && ox < TITLE_BLOCK_RIGHT;
      const middle = underBlock && below > ph / 2 - 2 ? ph - (below + ph - PAGE_MARGIN) / 2 : ph / 2;
      drawText(page, name, { x: (pw / 2) * CM, y: middle * CM - nameSize / 3, size: nameSize, font: fonts.label, grey: 0.92, centre: true, tracking: 0.05 });

      // The strips cut away on the left and top are tinted pale grey under the pattern, so the cut line reads as the edge
      // of something to cut off, not as one more line like the page frame or the pattern's own cutting lines (pretend
      // tester, Nov 20). The tint is far lighter than the ink the print check reads.
      const cutLeft = has(r, c - 1);
      const cutTop = has(r - 1, c);
      const strip = rgb(0.9, 0.9, 0.9);
      if (cutLeft) page.drawRectangle({ x: 0, y: 0, width: (PAGE_MARGIN + trim) * CM, height: ph * CM, color: strip });
      if (cutTop) page.drawRectangle({ x: 0, y: (ph - PAGE_MARGIN - trim) * CM, width: pw * CM, height: (PAGE_MARGIN + trim) * CM, color: strip });

      page.pushOperators(pushGraphicsState(), rectangle(PAGE_MARGIN * CM, PAGE_MARGIN * CM, tw * CM, th * CM), clip(), endPath());
      const view = { ox, oy, w: tw, h: th, left: PAGE_MARGIN, top: PAGE_MARGIN, ph };
      drawSheet(page, sheet, fonts, view);
      page.pushOperators(popGraphicsState());

      // The footer sits in the tile's last few millimetres, and piece labels printed through it (pretend-tester walk,
      // Nov 18). Where a page below repeats that strip in full (it's taped under that page) a band is cleared for the
      // footer, so nothing is lost. On a last-row page the strip may be the only copy of what's drawn there, so it's
      // left alone.
      const footWidth = (t: string) => fonts.label.widthOfTextAtSize(t, 7) + 0.15 * 7 * (t.length - 1);
      let footerLine = `${number} OF ${total}   ·   ROW ${String.fromCharCode(65 + r)}, COLUMN ${c + 1}   ·   PRINT AT 100% / ACTUAL SIZE`;
      // On a page cut on the left, the footer starts past the cut line: the line ran through "PAGE A2" (pretend tester, Nov 20).
      const footStart = cutLeft ? (PAGE_MARGIN + trim + 0.2) * CM : PAGE_MARGIN * CM;
      let footerX = footStart + 2.2 * CM;
      if (has(r + 1, c)) {
        // The join's diamonds sit on the bottom edge, and the first printed over "ROW A, COLUMN 1" (pretend tester,
        // Nov 18): the line goes in the gap between the two diamonds instead, shorter where it must be (the page's name
        // already says its row and column).
        const clear = 0.65 * CM;
        const [first, second] = joinMarks('below', r).map((f) => (PAGE_MARGIN + tw * f) * CM);
        if (footerX + footWidth(footerLine) > first - clear) {
          footerX = first + clear;
          // Keeping "/ ACTUAL SIZE" longest, the words most print boxes use: closer set, then without the page count,
          // before it goes (A4 pages lost it, DS walk, Nov 21).
          const shorter = [`${number} OF ${total}   ·   PRINT AT 100% / ACTUAL SIZE`, `${number} OF ${total} · PRINT AT 100% / ACTUAL SIZE`, 'PRINT AT 100% / ACTUAL SIZE', `${number} OF ${total}   ·   PRINT AT 100%`];
          footerLine = shorter.find((t) => footerX + footWidth(t) < second - clear) ?? `${number} OF ${total}`;
        }
        // From the cut line (the print area's edge where nothing is cut), so the grey strip isn't notched (DR walk, Nov
        // 20). The labels keep out of the footer row (footerRows in export.ts), so this clears only lines.
        const bandX = cutLeft ? (PAGE_MARGIN + trim) * CM : PAGE_MARGIN * CM;
        page.drawRectangle({ x: bandX, y: PAGE_MARGIN * CM, width: footerX - bandX + footWidth(footerLine) + 0.15 * CM, height: FOOTER_H * CM, color: rgb(1, 1, 1) });
      }

      // Trim guides: the left and top edges are cut along a solid line and laid over the page before. A tester taping
      // Letter pages couldn't tell which of two dashed lines to cut, the print area's border or the trim line, and
      // wasn't sure whether the half diamonds go over or beside each other (fit tester, Nov 20). So the cut line is the
      // only line on a cut edge, solid, with CUT and scissors in the margin beside it; the print area's faint edge is
      // drawn only where nothing is cut; and each diamond says whether this page goes over or under the page named.
      // (The cut line stays mid-grey: the print check reads the shared strips' dark ink only.)
      const x0 = PAGE_MARGIN * CM;
      const y0 = PAGE_MARGIN * CM;
      const x1 = (PAGE_MARGIN + tw) * CM;
      const y1 = (ph - PAGE_MARGIN) * CM;
      const edge = { thickness: 0.3, color: rgb(0.75, 0.75, 0.75) };
      const left = (PAGE_MARGIN + trim) * CM;
      const top = (ph - PAGE_MARGIN - trim) * CM;
      const right = (PAGE_MARGIN + tw - trim) * CM;
      const bottom = (PAGE_MARGIN + trim) * CM;
      const cutLine = { thickness: 1.5, color: rgb(0.45, 0.45, 0.45) };
      // On a right or bottom edge that the next page is laid over, one line where that page's cut edge goes, through
      // the diamonds. The print area's faint edge sat half the overlap outside the diamonds, on no line, so a tester saw
      // two lines on the right of each page and neither went through the diamond (Ice Peplum tester, Nov 29): sewists
      // join pattern pages line to line. The next page's cut line lands on this one. Thinner than a cut line, as it is
      // not cut. Dashed, as the other place to trim: a tester trimmed her pages on this side too, through the diamonds, and
      // asked for a line to show it (shift dress tester, Dec 6). Trimmed on both lines, the pages butt edge to edge.
      const meetLine = { thickness: 0.8, color: rgb(0.45, 0.45, 0.45), dashArray: [6, 3] };
      if (has(r, c + 1)) page.drawLine({ start: { x: right, y: y0 }, end: { x: right, y: y1 }, ...meetLine });
      else page.drawLine({ start: { x: x1, y: y0 }, end: { x: x1, y: y1 }, ...edge });
      // Along the foot, above the footer: the footer's band sits under the overlap, below this line.
      if (has(r + 1, c)) page.drawLine({ start: { x: cutLeft ? left : x0, y: bottom }, end: { x: has(r, c + 1) ? right : x1, y: bottom }, ...meetLine });
      else page.drawLine({ start: { x: x0, y: y0 }, end: { x: x1, y: y0 }, ...edge });
      if (!cutLeft) page.drawLine({ start: { x: x0, y: y0 }, end: { x: x0, y: y1 }, ...edge });
      if (!cutTop) page.drawLine({ start: { x: x0, y: y1 }, end: { x: x1, y: y1 }, ...edge });
      const clear = (b: { x: number; y: number; w: number; h: number }) => !inkInBox(sheet, view, b);
      const placed: { x: number; y: number; w: number; h: number }[] = [];
      if (cutLeft) {
        page.drawLine({ start: { x: left, y: y0 }, end: { x: left, y: y1 }, ...cutLine });
        cutWords(page, fonts.label, 'left', left, [y0, y1], joinMarks('right', r).map((f) => (PAGE_MARGIN + th * (1 - f)) * CM));
      }
      if (cutTop) {
        page.drawLine({ start: { x: x0, y: top }, end: { x: x1, y: top }, ...cutLine });
        cutWords(page, fonts.label, 'top', top, [x0, x1], joinMarks('below', r - 1).map((f) => (PAGE_MARGIN + tw * f) * CM));
      }
      for (const f of joinMarks('right', r)) {
        const y = (PAGE_MARGIN + th * (1 - f)) * CM;
        if (cutLeft) diamond(page, left, y, `OVER ${pageName(r, c - 1)}`, 'right', fonts.label, clear, mark, placed);
        if (has(r, c + 1)) diamond(page, right, y, `UNDER ${pageName(r, c + 1)}`, 'left', fonts.label, clear, mark, placed);
      }
      // A join's diamonds are placed by the upper page's row, on both its pages (as printCheck reads them).
      if (cutTop) for (const f of joinMarks('below', r - 1)) diamond(page, (PAGE_MARGIN + tw * f) * CM, top, `OVER ${pageName(r - 1, c)}`, 'below', fonts.label, clear, mark, placed);
      if (has(r + 1, c)) for (const f of joinMarks('below', r)) diamond(page, (PAGE_MARGIN + tw * f) * CM, bottom, `UNDER ${pageName(r + 1, c)}`, 'above', fonts.label, clear, mark, placed);
      drawText(page, `PAGE ${name}`, { x: footStart, y: FOOTER_Y * CM, size: 7, font: fonts.label, tracking: 0.2 });
      drawText(page, footerLine, {
        x: footerX,
        y: FOOTER_Y * CM,
        size: 7,
        font: fonts.label,
        grey: 0.4,
        tracking: 0.15,
      });
    }
  }
  if (!book) return doc.save();
  // The fabric lines are printed once, on the sewing page where they are used: every booklet had the whole paragraph twice
  // (pretend tester FN and FP walks, Dec 8 and 9).
  if (extras?.summary) addSummaryPage(doc, fonts, sheet, paper === 'a0' ? 'a4' : paper, used, total, extras.title, extras.guide?.fabric?.length ? { ...extras.summary, fabric: undefined } : extras.summary, [stepX, stepY], extras.name);
  if (extras?.summary?.lays?.length) addLayPages(doc, fonts, paper === 'a0' ? 'a4' : paper, extras.summary.lays);
  if (extras?.summary?.byHand?.length) addHandPages(doc, fonts, paper === 'a0' ? 'a4' : paper, extras.title, extras.summary.byHand);
  if (extras?.summary?.drafting?.length) addDraftingPages(doc, fonts, paper === 'a0' ? 'a4' : paper, extras.title, extras.summary.drafting);
  if (extras?.guide) addSewingPages(doc, fonts, paper === 'a0' ? 'a4' : paper, extras.title, extras.guide, extras.colour, extras.name);
  const checks = extras?.summary?.checks;
  if (checks?.length && checks.every((c) => c.ok)) addCheckListPage(doc, fonts, paper === 'a0' ? 'a4' : paper, checks);
  const cover = extras?.summary;
  if (cover?.flat) addCoverPage(doc, fonts, paper === 'a0' ? 'a4' : paper, extras!.title, { ...cover, flat: cover.flat }, extras!.name);
  return doc.save();
}

/** A projector page's thinnest line, in points: 1 mm, one projector pixel on the cloth. At 1 pt (0.35 mm) a line was a
 *  third of a pixel and still read thin on fabric after the bolder change (FM walk, Dec 8). */
const PROJECTOR_LINE = 0.1 * CM;
/** The size a projector page's small words grow to where they have room, in cm: 0.7 cm drawn, as in projector mode on
 *  screen (LEAST_WORDS in ProjectorMode). */
const PROJECTOR_WORDS = 0.7 / 0.85;

/** One page at true size for projecting onto fabric, in lines and words bold enough to see on cloth, light or on black. */
export async function toProjectorPdf(sheet: Sheet, opts: { dark?: boolean; title?: string } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  doc.setTitle(opts.title ? `Maison Tracé: ${opts.title} (projector)` : 'Maison Tracé projector file');
  const page = doc.addPage([sheet.width * CM, sheet.height * CM]);
  if (opts.dark) page.drawRectangle({ x: 0, y: 0, width: sheet.width * CM, height: sheet.height * CM, color: rgb(0, 0, 0) });
  drawSheet(
    page,
    grownWords(sheet, PROJECTOR_WORDS),
    fonts,
    { ox: 0, oy: 0, w: sheet.width, h: sheet.height, left: 0, top: 0, ph: sheet.height },
    opts.dark ? (g) => 1 - g * 0.6 : (g) => g,
    0.6,
    opts.dark ? 0 : 1,
    true,
  );
  return doc.save();
}

/** Size of one printed label, in cm: about what a woven label measures. */
const LABEL_SIZE = { w: 6, h: 2 };

/**
 * A sheet of twelve sew-in labels to print at home (Cat's pick L4): the name, the house, and the pattern's
 * code. For iron-on transfer paper that asks for a mirrored print, the page is flipped.
 */
export async function toLabelSheetPdf(name: string, code: string, opts: { paper?: 'a4' | 'letter'; mirror?: boolean } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = await embedFonts(doc);
  doc.setTitle(`Maison Tracé labels: ${code}`);
  const [pw, ph] = opts.paper === 'letter' ? [21.59, 27.94] : [21.0, 29.7];
  const page = doc.addPage([pw * CM, ph * CM]);
  const cols = 2, rows = 6, gap = 1;
  const gridW = cols * LABEL_SIZE.w + (cols - 1) * gap;
  const left = (pw - gridW) / 2, top = 4;
  // The heading reads the right way round even on a mirrored page, so it sits outside the flip.
  drawText(page, 'MAISON TRACÉ   ·   LABELS', { x: (pw / 2) * CM, y: (ph - 2) * CM, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4, centre: true });
  drawText(page, opts.mirror ? 'Mirrored for iron-on transfer paper. Cut along the grey lines.' : 'Print at 100%. Cut along the grey lines, then sew on or iron on.', {
    x: (pw / 2) * CM, y: (ph - 2.6) * CM, size: 8, font: fonts.body, grey: 0.4, centre: true,
  });
  if (opts.mirror) page.pushOperators(pushGraphicsState(), concatTransformationMatrix(-1, 0, 0, 1, pw * CM, 0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = (left + c * (LABEL_SIZE.w + gap)) * CM;
      const yTop = (ph - top - r * (LABEL_SIZE.h + gap)) * CM;
      page.drawRectangle({ x, y: yTop - LABEL_SIZE.h * CM, width: LABEL_SIZE.w * CM, height: LABEL_SIZE.h * CM, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.4 });
      const cx = x + (LABEL_SIZE.w / 2) * CM;
      drawText(page, `DRAFTED FOR ${name}`, { x: cx, y: yTop - 0.85 * CM, size: name.length > 12 ? 7 : 8.5, font: fonts.bodyMedium, tracking: 0.12, centre: true });
      drawText(page, `MAISON TRACÉ   ·   ${code}`, { x: cx, y: yTop - 1.45 * CM, size: 5.5, font: fonts.label, tracking: 0.25, grey: 0.25, centre: true });
    }
  if (opts.mirror) page.pushOperators(popGraphicsState());
  return doc.save();
}

/** A text flow over A4 or Letter pages, breaking to a new page when one fills. */
function flow(doc: PDFDocument, paper: 'a4' | 'letter', fonts: Fonts) {
  const [pw, ph] = paper === 'a4' ? [21.0, 29.7] : [21.59, 27.94];
  const left = 2 * CM;
  const width = (pw - 4) * CM;
  const st = { page: doc.addPage([pw * CM, ph * CM]), y: (ph - 2) * CM };
  const room = (need: number) => {
    if (st.y - need < 2 * CM) {
      st.page = doc.addPage([pw * CM, ph * CM]);
      st.y = (ph - 2) * CM;
    }
  };
  const wrap = (text: string, size: number, f: PDFFont, w = width - 18) => {
    text = printable(worded(text));
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (f.widthOfTextAtSize(next, size) > w && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const write = (text: string, size: number, f = fonts.body, indent = 0, gap = 4, grey = 0) => {
    const lines = wrap(text, size, f);
    room(lines.length * size * 1.35);
    for (const l of lines) {
      drawText(st.page, l, { x: left + indent, y: st.y, size, font: f, grey, worded: true });
      st.y -= size * 1.35;
    }
    st.y -= gap;
  };
  const label = (text: string, gap = 8) => {
    room(30);
    drawText(st.page, text, { x: left, y: st.y, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 });
    st.y -= 6;
    st.page.drawLine({ start: { x: left, y: st.y }, end: { x: left + width, y: st.y }, thickness: 0.4, color: rgb(0.75, 0.75, 0.75) });
    st.y -= gap + 6;
  };
  return { st, write, wrap, label, room, left, width, pw, ph };
}

// "51 cm" as the screen says it, not "51.0 cm" (pretend tester, Nov 18).
const fmt = (v: number) => String(Math.round(v * 10) / 10);

/** The pattern summary: finished measurements, the seam check and a map of how the pages join. */
function addSummaryPage(
  doc: PDFDocument,
  fonts: Fonts,
  sheet: Sheet,
  paper: 'a4' | 'letter',
  used: boolean[][],
  total: number,
  title: string,
  s: Summary,
  [stepX, stepY]: [number, number],
  name?: string,
) {
  const f = flow(doc, paper, fonts);
  const { st, write, label, room, left, width } = f;
  // The line goes onto a second where it is too long for the page, a part never split: "MADE FOR AN EXAMPLE BODY" ran
  // the line off the page's right edge and cut the pattern code's last letter, the code the fit form asks for (ES walk,
  // Nov 29). A long name for whom it was made would do the same.
  const headParts = ['MAISON TRACÉ', s.madeFor && madeForWords(s.madeFor), s.date, s.edition, s.code && `CODE ${s.code}`].filter((t): t is string => !!t).map((t) => t.toUpperCase());
  const headWidth = (t: string) => fonts.label.widthOfTextAtSize(printable(worded(t)), 7.5) + 0.3 * 7.5 * Math.max(0, t.length - 1);
  const headLines: string[] = [];
  for (const part of headParts) {
    const last = headLines.length - 1;
    if (last >= 0 && headWidth(`${headLines[last]}   ·   ${part}`) <= width) headLines[last] += `   ·   ${part}`;
    else headLines.push(part);
  }
  headLines.forEach((t, i) => drawText(st.page, t, { x: left, y: st.y - i * 12, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 }));
  st.y -= 26 + (headLines.length - 1) * 12;
  write(name ?? title[0].toUpperCase() + title.slice(1), 20, fonts.bodyMedium, 0, name || s.credit ? 6 : 18);
  if (name) write(title[0].toUpperCase() + title.slice(1), 9.5, fonts.body, 0, s.credit ? 6 : 18, 0.35);
  if (s.credit) write(s.credit, 9.5, fonts.body, 0, 18, 0.35);

  if (s.flat) {
    label('TECHNICAL FLAT');
    const f = s.flat;
    const k = Math.min(width / f.width, 200 / f.height);
    room(f.height * k + 24);
    // Centred across the page, front and back side by side.
    const x0 = left + (width - f.width * k) / 2;
    const y0 = st.y;
    drawFlat(st.page, f, x0, y0, k, fonts);
    st.y -= f.height * k + 34;
  }

  label('FINISHED MEASUREMENTS');
  const colX = [0, 0.45, 0.63, 0.81].map((f) => left + f * width);
  ['', 'BODY', 'EASE', 'FINISHED'].forEach((h, i) => drawText(st.page, h, { x: colX[i], y: st.y, size: 7, font: fonts.label, tracking: 0.2, grey: 0.4 }));
  st.y -= 16;
  for (const row of s.rows) {
    room(16);
    // In inches the ease is the finished size less the body, each as printed to the eighth, so the row adds up: a back
    // shoulder read "5 in, ease -1/8 in, finished 5 in" (DR walk, Nov 20). The finished size stays as the app shows it:
    // made the sum instead, the inch skirt's waist read 44-5/8 here and 44-3/4 in the app (DU walk, Nov 21).
    const eighth = 2.54 / 8;
    const toEighth = (cm: number) => Math.round(cm / eighth);
    const ease = inchMode && typeof row.finished === 'number' && row.body !== undefined && row.ease !== undefined ? (toEighth(row.finished) - toEighth(row.body)) * eighth : row.ease;
    const cells = [row.label, row.body !== undefined ? `${fmt(row.body)} cm` : '', ease !== undefined ? `${ease < 0 || Math.abs(ease) < 1e-9 ? '' : '+'}${fmt(ease)} cm` : '', typeof row.finished === 'number' ? `${fmt(row.finished)} cm` : row.finished];
    cells.forEach((t, i) => drawText(st.page, t, { x: colX[i], y: st.y, size: 10, font: i === 3 ? fonts.bodyMedium : fonts.body }));
    st.y -= 16;
  }
  st.y -= 14;

  if (s.fabric?.length) {
    label('FABRIC');
    s.fabric.forEach((l) => write(l, 9.5, fonts.body, 0, 2));
    st.y -= 12;
  }

  const passed = s.checks.filter((c) => c.ok).length;
  if (s.checks.length && passed === s.checks.length) {
    // All passed: one plain line here, and the list itself at the back. A full page of "front 90° + back 90.1° =
    // 180.1°" came before anything a sewist could use, and testers read it as pattern-cutter talk they had to follow
    // (cold tester walks, Dec 23).
    label('SEAM CHECK');
    write(`Before printing, the app checked that the seams which sew together match, ${passed === 1 ? 'and it passed' : `and all ${passed} checks passed`}. There's nothing for you to do here. The full list is at the back of this booklet, if you'd like to see it.`, 9.5, fonts.body, 0, 10);
    st.y -= 16;
  } else checkList(f, fonts, s.checks, passed);
  // The page map follows on a full page of its own, in the instructions (Cat, Nov 15).
  addMapPage(doc, fonts, sheet, paper, used, total, [stepX, stepY]);
}

/** The seam check list, under its plain-words intro, kept together on one page where it fits. */
function checkList(f: ReturnType<typeof flow>, fonts: Fonts, checks: Summary['checks'], passed: number) {
  const { st, write, wrap, label, room, left, width, ph } = f;
  const intro =
    passed === checks.length
      ? `Before printing, the app checked your pattern the way a pattern cutter would: seams that sew together are the same length (within 1 mm), curves meet smoothly across them (within 2°), centre lines are square and darts close neatly.${passed ? ` All ${passed} checks passed, so there's nothing for you to do here. The list is for reference only.` : ''}`
      : `Before printing, the app checked your pattern the way a pattern cutter would. ${passed} of ${checks.length} checks passed: please look at the ones marked CHECK before you cut.`;
  // Said in plain words first: a tester read the list alone as engineer's ticks (pretend tester, Nov 18).
  // A long check name ran on under its own figures ("...blends across the shoulder" over "front 90.1°", Nov 17), so
  // each column wraps within its own width and the row takes as many lines as the longer one needs.
  const detailAt = 0.48 * width;
  const rows = checks.map((c) => {
    const names = wrap(c.label, 9, fonts.body, detailAt - 46 - 10);
    const details = wrap(c.detail, 8.5, fonts.body, width - detailAt);
    return { c, names, details, lines: Math.max(names.length, details.length) };
  });
  // The list was split with a few checks left over on a page of their own (pretend-tester walk, Nov 17). When it runs
  // over by a little, its rows close up a touch to stay on this page (never closer than a wrapped line's own 11 pt);
  // when it can't, the whole check starts on the next page, kept together.
  const wraps = rows.reduce((a, r) => a + (r.lines - 1) * 11, 0);
  const head = 30 + wrap(intro, 9.5, fonts.body).length * 9.5 * 1.35 + 10;
  const room0 = st.y - 2 * CM - head;
  const closeUp = rows.length > 0 && 14 * rows.length + wraps > room0 && (room0 - wraps) / rows.length >= 11;
  const whole = head + 14 * rows.length + wraps;
  if (!closeUp && whole <= (ph - 4) * CM) room(whole);
  label('SEAM CHECK');
  write(intro, 9.5, fonts.body, 0, 10);
  const base = closeUp ? (st.y - 2 * CM - wraps) / rows.length : 14;
  for (const { c, names, details, lines } of rows) {
    const step = base + (lines - 1) * 11;
    room(step - 0.01);
    drawText(st.page, c.ok ? 'OK' : 'CHECK', { x: left, y: st.y, size: 7, font: fonts.label, tracking: 0.2, grey: c.ok ? 0.4 : 0 });
    names.forEach((l, i) => drawText(st.page, l, { x: left + 46, y: st.y - i * 11, size: 9, font: fonts.body, worded: true }));
    details.forEach((l, i) => drawText(st.page, l, { x: left + detailAt, y: st.y - i * 11, size: 8.5, font: fonts.body, grey: 0.4, worded: true }));
    st.y -= step;
  }
  st.y -= 16;
}

/** The seam check list on the booklet's last page, when every check passed. */
function addCheckListPage(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', checks: Summary['checks']) {
  checkList(flow(doc, paper, fonts), fonts, checks, checks.length);
}

/** Words on a piece that mark it rather than name it: on a narrow piece they sit right by its name block. */
const MARKING_WORDS = /^(GRAIN|FOLD|PLACE ON FOLD|CREASE LINE ON GRAIN|BUTTONHOLE|PLEAT)$/;

/** The page map on a page of its own, as large as the page allows (Cat, Nov 15: it was a small sketch under the seam
 *  check, too small to tape by): how to print and join the pages, and every page's place over the pieces. */
function addMapPage(doc: PDFDocument, fonts: Fonts, sheet: Sheet, paper: 'a4' | 'letter', used: boolean[][], total: number, [stepX, stepY]: [number, number]) {
  const { st, write, label, left, width } = flow(doc, paper, fonts);
  label('PAGE LAYOUT');
  write(
    `Print page A2 first, at 100% (actual size), and measure its 10 cm test square; then print the other ${total - 1} pattern ${total === 2 ? 'page' : 'pages'} (page A1 has your pattern code). Cut each page along the solid line marked CUT on its left and top edges, then lay it over the page before it, its cut edge on the line there, so the half diamonds make whole ones (each diamond says whether its page goes OVER or UNDER the page named), and tape. Or, if you'd rather butt the pages edge to edge, trim the right and bottom edges as well, on the dashed line through the diamonds there, and tape the edges together so the half diamonds meet.${used.flat().some((u) => !u) ? " Pages with nothing on them aren't printed, so there are gaps in the numbers: leave a gap where a page is missing, as on the map below." : ''}`,
    9.5,
    fonts.body,
    0,
    10,
  );
  // The map: the pieces' cutting lines with the page grid over them, filling the rest of the page.
  st.y -= 6;
  const k = Math.min(width / sheet.width, (st.y - 2 * CM - 10) / sheet.height);
  const x0 = left;
  const y0 = st.y;
  const at = (q: P) => ({ x: x0 + q.x * k, y: y0 - q.y * k });
  for (const pr of sheet.prims) {
    if (pr.kind !== 'poly' || pr.style !== 'cut') continue;
    const d = pr.pts.map((q, i) => `${i ? 'L' : 'M'}${(q.x * k).toFixed(2)} ${(q.y * k).toFixed(2)}`).join(' ') + ' Z';
    // Mid grey, so the page names (dark, over them) read first: the map is for finding a page (DT walk, Nov 21).
    st.page.drawSvgPath(d, { x: x0, y: y0, borderColor: rgb(0.55, 0.55, 0.55), borderWidth: 0.6 });
  }
  const [pw0, ph0] = [stepX + OVERLAP, stepY + OVERLAP];
  used.forEach((row, r) =>
    row.forEach((on, c) => {
      if (!on) return;
      const a = at({ x: c * stepX, y: r * stepY });
      st.page.drawRectangle({ x: a.x, y: a.y - ph0 * k, width: pw0 * k, height: ph0 * k, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.4, borderDashArray: [2, 2] });
    }),
  );
  const cuts = sheet.prims.filter((pr) => pr.kind === 'poly' && pr.style === 'cut').map((pr) => (pr.kind === 'poly' ? pr.pts : []));
  const size = Math.max(7, Math.min(16, ph0 * k * 0.18));
  // Each piece's name on the map, about where it sits on the piece, so it shows which pages make which piece (DT walk,
  // Nov 21). A piece's name is the bigger words just above its "PIECE 2 OF 11 · CUT 2" line, in its name block.
  const inPiece = (q: P, pts: P[]) =>
    pts.reduce((inside, a, i) => {
      const b = pts[(i + 1) % pts.length];
      return (a.y > q.y) !== (b.y > q.y) && q.x < a.x + ((q.y - a.y) * (b.x - a.x)) / (b.y - a.y) ? !inside : inside;
    }, false);
  const words = sheet.prims.filter((pr): pr is Extract<Prim, { kind: 'text' }> => pr.kind === 'text' && pr.text.trim() !== '');
  const pieceSize = Math.max(5.5, Math.min(7.5, ph0 * k * 0.08));
  // Clear of the page names in each page's corner, which go on after.
  const nameBox = (r: number, c: number) => {
    const a = at({ x: c * stepX, y: r * stepY });
    return { x: a.x + 2, y: a.y - size - 5, w: fonts.label.widthOfTextAtSize(pageName(r, c), size) + 0.1 * size * 3 + 4, h: size + 4 };
  };
  const nameBoxes = used.flatMap((row, r) => row.flatMap((on, c) => (on ? [nameBox(r, c)] : [])));
  const meets = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // The piece names already on the map, which the next keeps clear of.
  const onMap: { x: number; y: number; w: number; h: number }[] = [];
  for (const pts of cuts) {
    const mine = words.filter((w) => inPiece(w.at, pts));
    const tag = mine.find((w) => /^PIECE \d/.test(w.text));
    if (!tag) continue;
    // Just above the tag, or beside it on its own line: a narrow piece's name and cutting share one line, name to the
    // left, so the trousers' fly pieces, welts and belt loops went unnamed on the map (FN walk, Dec 8).
    const along = (w: Prim & { kind: 'text' }) => {
      const r = ((tag.rotate ?? 0) * Math.PI) / 180;
      const [dx, dy] = [w.at.x - tag.at.x, w.at.y - tag.at.y];
      // On the line, and within the width of a name block: not some other word further along it.
      return Math.abs(dx * Math.sin(r) - dy * Math.cos(r)) < 0.3 * w.size && Math.abs(dx * Math.cos(r) + dy * Math.sin(r)) < 15;
    };
    const lines = mine.filter((w) => w !== tag && !MARKING_WORDS.test(w.text) && w.size > tag.size && w.rotate === tag.rotate && (Math.hypot(w.at.x - tag.at.x, w.at.y - tag.at.y) < 4 * w.size || along(w)));
    if (!lines.length) continue;
    const mid = at({ x: lines.reduce((t, w) => t + w.at.x, 0) / lines.length, y: lines.reduce((t, w) => t + w.at.y, 0) / lines.length });
    const name = lines.map((w) => w.text).join(' ');
    const width = (t: string) => fonts.label.widthOfTextAtSize(t, pieceSize) + 0.08 * pieceSize * (t.length - 1);
    // On one line, or two where one line would run into the page names or a name already on the map: the Ice Peplum's
    // TOP CENTRE BACK ran into TOP SIDE BACK beside it (FH walk, Dec 6).
    const words2 = name.split(' ');
    const halves = words2.length < 2 ? [] : words2.slice(1).map((_, i) => [words2.slice(0, i + 1).join(' '), words2.slice(i + 1).join(' ')]).sort((a, b) => Math.max(...a.map(width)) - Math.max(...b.map(width)));
    const tries = [[name], ...halves.slice(0, 1)];
    const lead = pieceSize * 1.15;
    const box = (q: { x: number; y: number }, ls: string[]) => ({ x: q.x - 1.5, y: q.y - 1.5 - lead * (ls.length - 1), w: Math.max(...ls.map(width)) + 3, h: pieceSize + 3 + lead * (ls.length - 1) });
    // Kept inside the map: WAISTBAND, CURVED, centred on a piece at its left edge, ran off it (FO walk, Dec 8).
    const inMap = (w: number) => Math.min(Math.max(mid.x - w / 2, x0 + 1.5), x0 + sheet.width * k - w - 1.5);
    const spotsFor = (ls: string[]) => [0, -1, 1, -2, 2, -3, 3].map((d) => ({ x: inMap(Math.max(...ls.map(width))), y: mid.y - pieceSize / 2 + ((ls.length - 1) * lead) / 2 + d * pieceSize * 1.5 }));
    const free = (q: { x: number; y: number }, ls: string[]) => ![...nameBoxes, ...onMap].some((b) => meets(box(q, ls), b));
    let ls = tries[0];
    let q = spotsFor(ls).find((sp) => free(sp, ls));
    for (const t of tries.slice(1)) {
      if (q) break;
      const sp = spotsFor(t).find((x) => free(x, t));
      if (sp) [ls, q] = [t, sp];
    }
    q ??= spotsFor(ls)[0];
    const b = box(q, ls);
    onMap.push(b);
    // On a white patch: the piece's own outline or a seam may run through the middle of it.
    st.page.drawRectangle({ x: b.x, y: b.y, width: b.w, height: b.h, color: rgb(1, 1, 1) });
    // Each line centred under the first.
    const across = Math.max(...ls.map(width));
    ls.forEach((t, i) => drawText(st.page, t, { x: q!.x + (across - width(t)) / 2, y: q!.y - lead * i, size: pieceSize, font: fonts.label, tracking: 0.08, grey: 0.4 }));
  }
  // Page names as large as the boxes allow, so each taped page can be found on the map at a glance, dark over the grey
  // outlines. Always the same place, each page's top left corner: names moved to dodge the outlines jumped about from
  // page to page (DT walk, Nov 21). Where an outline runs under one, a white patch keeps the letters clear.
  const crossed = (b: { x: number; y: number; w: number; h: number }) => {
    const [bx0, bx1, by0, by1] = [(b.x - x0) / k, (b.x + b.w - x0) / k, (y0 - b.y - b.h) / k, (y0 - b.y) / k];
    const inside = (q: P) => q.x >= bx0 && q.x <= bx1 && q.y >= by0 && q.y <= by1;
    return cuts.some((pts) =>
      [...pts, pts[0]].some((q, i, all) => {
        if (!i) return false;
        const a = all[i - 1];
        if (inside(a) || inside(q)) return true;
        if (Math.max(a.x, q.x) < bx0 || Math.min(a.x, q.x) > bx1 || Math.max(a.y, q.y) < by0 || Math.min(a.y, q.y) > by1) return false;
        const side = (c: P) => (q.x - a.x) * (c.y - a.y) - (q.y - a.y) * (c.x - a.x);
        const cs = [side({ x: bx0, y: by0 }), side({ x: bx1, y: by0 }), side({ x: bx0, y: by1 }), side({ x: bx1, y: by1 })];
        return Math.min(...cs) <= 0 && Math.max(...cs) >= 0;
      }),
    );
  };
  used.forEach((row, r) =>
    row.forEach((on, c) => {
      if (!on) return;
      const a = at({ x: c * stepX, y: r * stepY });
      const name = pageName(r, c);
      const w = fonts.label.widthOfTextAtSize(name, size) + 0.1 * size * (name.length - 1);
      const q = { x: a.x + 4, y: a.y - size - 3 };
      const patch = { x: q.x - 2, y: q.y - 2, w: w + 4, h: size + 4 };
      if (crossed(patch)) st.page.drawRectangle({ x: patch.x, y: patch.y, width: patch.w, height: patch.h, color: rgb(1, 1, 1) });
      drawText(st.page, name, { x: q.x, y: q.y, size, font: fonts.label, tracking: 0.1, grey: 0.15 });
    }),
  );
  st.y -= sheet.height * k + 10;
}

/** The cutting layouts: the fabric drawn lengthwise across the page, each piece where it is cut. */
function addLayPages(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', lays: Lay[]) {
  const { write, label, st, room, left, width } = flow(doc, paper, fonts);
  drawText(st.page, 'MAISON TRACÉ   ·   CUTTING LAYOUT', { x: left, y: st.y, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 });
  st.y -= 26;
  write('Cutting layout', 20, fonts.bodyMedium, 0, 8);
  for (const lay of lays) {
    const k = width / Math.max(lay.length, 60);
    const h = lay.across * k;
    // Keep the heading and words on the page with their drawing.
    room(h + 90);
    label(lay.hide ? `LEATHER: ABOUT ${hideSqFt(lay)} SQ FT OF HIDE` : `${lay.fabric === 'lining' ? 'LINING' : lay.fabric === 'interlining' ? 'COUTIL' : 'FABRIC'}: ${lay.metres.toFixed(1)} M OF ${lay.width} CM WIDE`);
    // Said once: the lining's page repeated the fabric's lines word for word.
    write(lay !== lays[0] && layWords(lay) === layWords(lays[0]) ? 'Lay it out the same way as the fabric.' : layWords(lay), 9.5, fonts.body, 0, 10);
    room(h + 24);
    const x0 = left;
    const y0 = st.y;
    // Fabric along the page: its length runs left to right, the fold (or a selvedge) along the top.
    const at = (q: P) => `${(q.y * k).toFixed(2)} ${(q.x * k).toFixed(2)}`;
    st.page.drawRectangle({ x: x0, y: y0 - h, width: lay.length * k, height: h, color: rgb(0.96, 0.96, 0.96) });
    st.page.drawLine({ start: { x: x0, y: y0 }, end: { x: x0 + lay.length * k, y: y0 }, thickness: 0.8, dashArray: lay.folded ? [4, 2] : undefined });
    const key: string[] = [];
    for (const pl of lay.placements) {
      const d = pl.pts.map((q, i) => `${i ? 'L' : 'M'}${at(q)}`).join(' ') + ' Z';
      st.page.drawSvgPath(d, { x: x0, y: y0, borderColor: rgb(0, 0, 0), borderWidth: 0.7, color: rgb(1, 1, 1) });
      const name = pl.name.toUpperCase() + (pl.single ? ' (1 LAYER)' : '');
      // A name wider or taller than its piece ran into the next piece's ("COLLAR" into "POCKET FACING" on the vest, the
      // trouser's belt loops over its fly facing, Nov 17). It breaks onto lines that fit the piece, a size smaller if
      // need be; a piece too small for even that carries a number, named in a key under the layout.
      const xs = pl.pts.map((q) => q.y * k);
      const ys = pl.pts.map((q) => q.x * k);
      // Most pieces aren't boxes, so a name gets the middle part of its piece's width, centred in its box.
      const roomW = 0.8 * (Math.max(...xs) - Math.min(...xs)) - 3;
      const mid = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 };
      const roomH = Math.max(...ys) - Math.min(...ys) - 2;
      const wide = (t: string, sz: number) => fonts.label.widthOfTextAtSize(t, sz) + 0.1 * sz * Math.max(0, t.length - 1);
      const fit = (sz: number) => {
        const lines: string[] = [];
        for (const word of name.split(' ')) {
          const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
          if (lines.length && wide(next, sz) <= roomW) lines[lines.length - 1] = next;
          else lines.push(word);
        }
        return lines.every((l) => wide(l, sz) <= roomW) && lines.length * sz * 1.2 <= roomH ? lines : undefined;
      };
      // The name sits where its whole box is inside the piece: centred in the piece's box, a curved piece's edge ran
      // through it (release walk, Dec 4: the opened peplum front's hem line through the "NT" of PEPLUM FRONT).
      const poly = pl.pts.map((q) => ({ x: q.y * k, y: q.x * k }));
      const placed = (ls: string[], sz: number) => labelSpot(poly, Math.max(...ls.map((l) => wide(l, sz))), ls.length * sz * 1.2, mid);
      let size = 6;
      let lines = fit(6);
      let spot = lines && placed(lines, 6);
      if (!spot) {
        const small = fit(5);
        const there = small && placed(small, 5);
        if (there) [lines, size, spot] = [small, 5, there];
        else if (!lines) lines = fit((size = 5));
      }
      // A piece with no room for its name inside it, nor anywhere its name's box stays on it (a bias strip lying at 45
      // degrees, whose name ran into the next strip's, Dec 6), carries a number too. Pieces of one name share one.
      if (!lines || !spot) {
        if (!key.includes(name)) key.push(name);
        size = 6;
        lines = [String(key.indexOf(name) + 1)];
      }
      const shown = lines;
      const c = spot ?? mid;
      shown.forEach((l, i) =>
        drawText(st.page, l, { x: x0 + c.x, y: y0 - c.y - size / 3 + ((shown.length - 1) / 2 - i) * size * 1.2, size, font: fonts.label, tracking: 0.1, centre: true }),
      );
    }
    drawText(st.page, lay.folded ? 'FOLD' : 'SELVEDGE', { x: x0, y: y0 + 4, size: 6.5, font: fonts.label, tracking: 0.2, grey: 0.4 });
    drawText(st.page, lay.folded ? 'SELVEDGES' : 'SELVEDGE', { x: x0, y: y0 - h - 10, size: 6.5, font: fonts.label, tracking: 0.2, grey: 0.4 });
    st.y -= h + 24;
    if (key.length) {
      st.y += 4;
      write(key.map((n, i) => `${i + 1}  ${n}`).join('     '), 7.5, fonts.label, 0, 12);
    }
  }
}

/** The atelier view in print: how each piece was drafted, point by point, matching the numbers on the pattern. */
function addDraftingPages(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', title: string, drafting: NonNullable<Summary['drafting']>) {
  const { write, label, st, room, left } = flow(doc, paper, fonts);
  drawText(st.page, 'MAISON TRACÉ   ·   ATELIER VIEW', { x: 2 * CM, y: st.y, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 });
  st.y -= 26;
  write(`How your ${title} was drafted`, 20, fonts.bodyMedium, 0, 8);
  write(
    'Each piece is drafted flat from your own measurements, in a frame of rectangles, the way a pattern cutter drafts by hand. The numbers match the points on the pattern. Lengths include the ease for the fit you chose.',
    9.5,
    fonts.body,
    0,
    14,
  );
  for (const d of drafting) {
    label(d.piece.toUpperCase());
    for (const pt of d.points) {
      room(14);
      drawText(st.page, pt.n, { x: left, y: st.y, size: 9, font: fonts.label, tracking: 0.05 });
      write(pt.note, 9.5, fonts.body, 24, 4);
    }
    st.y -= 10;
  }
}

/**
 * The draft-it-by-hand guide: for each piece, a small drawing of its frame, outline and numbered points,
 * with how each point is found, so it can be drafted again full size on pattern paper with a ruler.
 */
function addHandPages(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', title: string, pieces: HandPiece[]) {
  const { write, label, st, room, left, width } = flow(doc, paper, fonts);
  drawText(st.page, 'MAISON TRACÉ   ·   DRAFT IT BY HAND', { x: 2 * CM, y: st.y, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 });
  st.y -= 26;
  write(`Draft your ${title} by hand`, 20, fonts.bodyMedium, 0, 8);
  write(
    'You can draw this pattern yourself, full size, instead of taping printed pages. You need pattern paper (or brown paper) a little bigger than each piece, a long ruler, a set square or anything with a true right angle, a French curve or a flexible curve for the neck and armholes, a pencil and a tape measure.',
    9.5,
    fonts.body,
    0,
    6,
  );
  write(
    'Work each piece in order. Draw the frame first: the long lines that start square to each other. Then mark each numbered point in turn, measuring as the note says, and join them. Straight edges are drawn with the ruler; curves follow the drawing through the points. Lengths are in cm and already include the ease for your fit. Add the seam allowance last, the same width all round (wider at a hem), and copy the notches, grain line and dart lines.',
    9.5,
    fonts.body,
    0,
    14,
  );
  for (const hp of pieces) {
    const all = [...hp.outline, ...hp.frame.flat()];
    const xs = all.map((q) => q.x);
    const ys = all.map((q) => q.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const maxH = 10 * CM;
    const k = Math.min((width * 0.55) / Math.max(x1 - x0, 1), maxH / Math.max(y1 - y0, 1));
    const h = (y1 - y0) * k;
    // The piece's name stays with its drawing.
    room(h + 50);
    label(hp.piece.toUpperCase());
    const top = st.y - 6;
    const at = (q: P) => ({ x: left + (q.x - x0) * k, y: top - (q.y - y0) * k });
    const poly = (pts: P[], opts: { closed?: boolean; grey?: number; dash?: number[]; w?: number }) => {
      for (let i = 1; i < pts.length + (opts.closed ? 1 : 0); i++) {
        const a = at(pts[i - 1]);
        const b = at(pts[i % pts.length]);
        st.page.drawLine({ start: a, end: b, thickness: opts.w ?? 0.6, color: rgb(opts.grey ?? 0, opts.grey ?? 0, opts.grey ?? 0), dashArray: opts.dash });
      }
    };
    for (const f of hp.frame) poly(f, { grey: 0.6, dash: [3, 2], w: 0.5 });
    poly(hp.outline, { closed: true, w: 0.8 });
    for (const ln of hp.lines) poly(ln, { grey: 0.35, w: 0.5 });
    for (const pt of hp.points) {
      const a = at(pt.at);
      st.page.drawCircle({ x: a.x, y: a.y, size: 1.6, color: rgb(0, 0, 0) });
      drawText(st.page, pt.n, { x: a.x + 3, y: a.y + 2, size: 7.5, font: fonts.label });
    }
    // Notes beside the drawing where there is room, else below it.
    const notesLeft = left + (x1 - x0) * k + 18;
    const saved = st.y;
    st.y = top;
    const noteWidth = left + width - notesLeft;
    if (noteWidth > 150) {
      for (const pt of hp.points) {
        const lines = wrapText(pt.note, 8.5, fonts.body, noteWidth - 16);
        drawText(st.page, pt.n, { x: notesLeft, y: st.y, size: 8.5, font: fonts.label });
        for (const l of lines) {
          drawText(st.page, l, { x: notesLeft + 16, y: st.y, size: 8.5, font: fonts.body, worded: true });
          st.y -= 8.5 * 1.35;
        }
        st.y -= 3;
      }
      st.y = Math.min(st.y, top - h) - 14;
    } else {
      st.y = Math.min(saved, top - h) - 14;
      for (const pt of hp.points) {
        room(14);
        drawText(st.page, pt.n, { x: left, y: st.y, size: 9, font: fonts.label, tracking: 0.05 });
        write(pt.note, 9.5, fonts.body, 24, 4);
      }
    }
    st.y -= 8;
  }
}

function wrapText(text: string, size: number, f: PDFFont, w: number) {
  text = printable(worded(text));
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (f.widthOfTextAtSize(next, size) > w && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Sewing steps after the pattern pages, so the tiled pages keep their numbers. */
function addSewingPages(doc: PDFDocument, fonts: Fonts, paper: 'a4' | 'letter', title: string, guide: SewingGuide, colour?: string, name?: string) {
  const sides = sideFills(colour);
  const [sr, sg, sb] = [1, 3, 5].map((i) => parseInt(STITCH.slice(i, i + 2), 16) / 255);
  const fillOf = (hex: string) => rgb(...([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]));
  const { write, wrap, label, st, room } = flow(doc, paper, fonts);
  drawText(st.page, 'MAISON TRACÉ', { x: 2 * CM, y: st.y, size: 7.5, font: fonts.label, tracking: 0.3, grey: 0.4 });
  st.y -= 26;
  // Mid-sentence, the description's capital goes: "How to sew your Hip-length vest" (pretend tester, Nov 18).
  // Only a plain first word is lowered, so a name stays a name ("Peter Pan-collar top", "Bermuda Shorts").
  const described = /^[A-Z][a-z-]*(?=[ ,][a-z]|$)/.test(title) ? title[0].toLowerCase() + title.slice(1) : title;
  // A house look is called by its name, with what it is underneath: the whole description as the heading ran to two
  // or three lines on the barrel trousers ("39 in low-rise barrel-leg trousers with a fly front, ...", Dec 22 walk).
  if (name) {
    write(`How to sew your ${name}`, 20, fonts.bodyMedium, 0, 6);
    write(described[0].toUpperCase() + described.slice(1), 10, fonts.body, 0, 18, 0.4);
  } else write(`How to sew your ${described}`, 20, fonts.bodyMedium, 0, 18);
  if (guide.fabric?.length) {
    label('YOUR FABRIC');
    // A note the steps below repeat word for word is left to the steps: "Before cutting" was also step 1 in every
    // booklet, and a sheer's cutting paragraph was also its own step (pretend tester FQ walk, Dec 9).
    const inSteps = (l: string) => guide.steps.some((s) => s.text.includes(l.slice(l.indexOf(': ') + 2)));
    for (const l of guide.fabric.filter((l) => !/^(Before cutting|Cut): /.test(l) || !inSteps(l))) {
      // The muslin note one sentence a line, as Cut it shows it: as one paragraph it was a wall of text on the first
      // sewing page (Dec 25 sweep of old flags; the screen was split on Dec 22).
      const muslin = /^Sewing in muslin \(calico\): /.exec(l);
      if (!muslin) write(l, 10, fonts.body, 0, 1);
      else {
        write('Sewing in muslin (calico):', 10, fonts.body, 0, 1);
        for (const line of l.slice(muslin[0].length).split(/(?<=\.)\s+/)) write(`- ${line[0].toUpperCase()}${line.slice(1)}`, 10, fonts.body, 0, 1);
      }
    }
    st.y -= 14;
  }
  label('YOU WILL NEED');
  // The tools last, under their own word: the zip foot read as one more thing sewn in (tools walk, Dec 29).
  const need = needs(guide.notions);
  [...need.cloth, ...need.notions].forEach((n) => write(`-  ${n}`, 10, fonts.body, 0, 1));
  if (need.tools.length) {
    st.y -= 6;
    write('Tools', 10, fonts.bodyMedium, 0, 1);
    need.tools.forEach((n) => write(`-  ${n}`, 10, fonts.body, 0, 1));
  }
  st.y -= 14;
  // One key for every drawing below, before the first of them, as on Print's list (EL cold read, Nov 27). The heading,
  // the key and the first step's heading and a row of drawings go over to a new page together.
  const drawings = guideDrawings(guide.steps);
  room(30 + keyLines(drawings).length * 10 + 10 + 11 * 1.35 + 24 * 5.3 + 14);
  label('STEPS');
  drawKey(drawings);
  // The room a step's heading, words and first drawings take.
  const stepNeed = (s: SewingGuide['steps'][number]) => {
    const frames = stepFrames(s.title, stepLines(s.text));
    const words = 11 * 1.35 + 2 + wrap(s.text, 10, fonts.body).length * 10 * 1.35;
    // Down to the foot of its words or its small drawing, when it has no close-ups.
    return { frames, first: words + (frames.length ? 24 * 5.3 + 14 : 0), whole: frames.length ? undefined : words + (s.diagram ? 8 + DIAGRAMS[s.diagram].h * 3.2 + 10 : 0) };
  };
  guide.steps.forEach((s, i) => {
    // A step's heading was left alone at the foot of a page (pretend-tester walk, Nov 17): its words, which never split,
    // had gone over to the next. The heading goes over with them.
    // A step with close-ups keeps its words and their first row of drawings on one page.
    const { frames, first, whole } = stepNeed(s);
    // The last step never goes over to a page on its own: the Blush Shift's A4 booklet ended on a page holding only step
    // 14's two lines (pretend tester ER walk, Nov 29). When this step, the one before the last, fits but the two together
    // don't, this one goes over with it. A step with close-ups is left alone, as its rows already find their own pages.
    const last = guide.steps[i + 1] && i + 2 === guide.steps.length ? stepNeed(guide.steps[i + 1]) : undefined;
    room(whole !== undefined && last && st.y - whole >= 2 * CM ? whole + 12 + last.first : first);
    write(`${i + 1}. ${s.title}`, 11, fonts.bodyMedium, 0, 2);
    write(s.text, 10, fonts.body, 18, 8);
    // The close-ups take the place of the step's one small drawing.
    if (frames.length) drawFrames(frames, `${i + 1}. ${s.title}`);
    else if (s.diagram) drawDiagram(s.diagram);
  });

  /** A trickier step's close-ups (Nov 27), two to a row under its words, in the step's order. Unnumbered: a number beside each read as a sentence number that matched nothing (EJ cold read, Nov 27). Two to a
   *  row keeps their small capitals near 8 pt; three to a row made them 5 pt, too small to read beside the machine. */
  function drawFrames(frames: Diagram[], heading: string) {
    const k = 5.3;
    const gap = 10;
    const across = 2;
    for (let r = 0; r < frames.length; r += across) {
      const row = frames.slice(r, r + across);
      const tall = Math.max(...row.map((d) => d.h)) * k;
      // A row that goes over to a new page takes its step's name with it: the Ice Peplum's page 9 opened on step 8's
      // drawings under no heading, read as step 9's (pretend tester EK walk, Nov 27).
      const was = st.page;
      room(tall + 14);
      if (st.page !== was) write(`${heading} (continued)`, 11, fonts.bodyMedium, 0, 6);
      row.forEach((d, j) => {
        const x = 2 * CM + 18 + j * (42 * k + gap);
        drawDiagramAt(d, x, st.y, k);
      });
      st.y -= tall + 12;
    }
  }

  /** One drawing with its top left corner at (x, y), `k` points to a unit, its small capitals in the label face. */
  function drawDiagramAt(dg: Diagram, x: number, y: number, k: number) {
    for (const pt of dg.parts) {
      const d = pt.pts.map((q, j) => `${j ? 'L' : 'M'}${(q.x * k).toFixed(2)} ${(q.y * k).toFixed(2)}`).join(' ') + (pt.closed ? ' Z' : '');
      // Colour by side as on screen (Cat, Dec 5): a side's own fill, the stitching in thread red; the rest as before.
      const fill = pt.side ? fillOf(pt.kind === 'fold' ? shadeOf(sides[pt.side]) : sides[pt.side]) : pt.kind === 'cloth' ? rgb(0.95, 0.95, 0.95) : pt.kind === 'fold' ? rgb(0.86, 0.86, 0.86) : undefined;
      const stitch = pt.kind === 'machine' || pt.kind === 'thread';
      const dash = pt.kind === 'machine' ? [2, 1.2] : pt.kind === 'thread' ? [6, 3] : pt.kind === 'under' ? [1.5, 1.5] : pt.kind === 'chalk' ? [0, 1.8] : undefined;
      const grey = pt.kind === 'under' ? 0.55 : 0;
      st.page.drawSvgPath(d, {
        x,
        y,
        color: pt.closed ? fill : undefined,
        borderColor: stitch ? rgb(sr, sg, sb) : rgb(grey, grey, grey),
        borderWidth: pt.kind === 'hand' || pt.kind === 'thread' ? 0.9 : pt.kind === 'cloth' || pt.kind === 'fold' ? 0.6 : pt.kind === 'chalk' ? 0.9 : 0.7,
        borderDashArray: dash,
        // Chalk as round dots: a zero-length dash with a round end.
        borderLineCap: pt.kind === 'chalk' ? LineCapStyle.Round : undefined,
      });
    }
    for (const n of dg.notes ?? []) {
      const size = 1.45 * k;
      // drawText centres on its own; a note set to end at its point is moved back by its width.
      const w = n.end ? fonts.label.widthOfTextAtSize(n.text, size) + 0.08 * size * (n.text.length - 1) : 0;
      drawText(st.page, n.text, { x: x + n.at.x * k - w, y: y - n.at.y * k, size, font: fonts.label, tracking: 0.08, grey: 0.25, worded: true, centre: n.mid });
    }
  }

  /** A step's small drawing, under its words: black lines, the cloth in light grey. */
  function drawDiagram(id: DiagramId) {
    const dg = DIAGRAMS[id];
    const k = 3.2; // points per unit: 40 units is about 4.5 cm
    room(dg.h * k + 10);
    drawDiagramAt(dg, 2 * CM + 18, st.y, k);
    st.y -= dg.h * k + 12;
  }

  /** What the dashed, grey, dotted and shaded lines in the drawings mean, as on screen (cold read, Nov 27), as many to a
   *  line as fit. */
  function keyLines(dgs: Diagram[]): string[][] {
    const lineW = (t: string) => fonts.label.widthOfTextAtSize(t, 7) + 0.1 * 7 * (t.length - 1);
    const lines: string[][] = [];
    for (const t of keyFor(...dgs).map((t) => t.toUpperCase())) {
      const last = lines[lines.length - 1];
      if (last && last.reduce((w, u) => w + lineW(u) + KEY_GAP, 0) + lineW(t) <= st.page.getWidth() - 4 * CM - 18) last.push(t);
      else lines.push([t]);
    }
    return lines;
  }

  /** The key for the drawings, each line's baseline on st.y as the words are written, and a step's gap after so the
   *  first heading clears it. */
  function drawKey(dgs: Diagram[]) {
    const lines = keyLines(dgs);
    for (const ln of lines) {
      room(10);
      let x = 2 * CM + 18;
      for (const t of ln) x += drawText(st.page, t, { x, y: st.y, size: 7, font: fonts.label, tracking: 0.1, grey: 0.4 }) + KEY_GAP;
      st.y -= 10;
    }
    if (lines.length) st.y -= 10;
  }
}

/** Whether a point is inside a closed outline (even-odd). */
function inside(poly: { x: number; y: number }[], x: number, y: number): boolean {
  let at = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) at = !at;
  }
  return at;
}

/** The centre nearest `mid` for a w by h label box that lies wholly inside the outline, with a little room round it;
 *  undefined when none does. */
export function labelSpot(poly: { x: number; y: number }[], w: number, h: number, mid: { x: number; y: number }): { x: number; y: number } | undefined {
  const pad = 3;
  const xs = poly.map((q) => q.x);
  const ys = poly.map((q) => q.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const fits = (cx: number, cy: number) => {
    const [l, r, t, b] = [cx - w / 2 - pad, cx + w / 2 + pad, cy - h / 2 - pad, cy + h / 2 + pad];
    const n = Math.max(2, Math.ceil((r - l) / 2));
    for (let i = 0; i <= n; i++) {
      const x = l + ((r - l) * i) / n;
      if (!inside(poly, x, t) || !inside(poly, x, b) || !inside(poly, x, (t + b) / 2)) return false;
    }
    return inside(poly, l, cy) && inside(poly, r, cy);
  };
  if (fits(mid.x, mid.y)) return mid;
  let best: { x: number; y: number } | undefined;
  let far = Infinity;
  const STEPS = 24;
  for (let i = 0; i <= STEPS; i++)
    for (let j = 0; j <= STEPS; j++) {
      const p = { x: x0 + ((x1 - x0) * i) / STEPS, y: y0 + ((y1 - y0) * j) / STEPS };
      const d = Math.hypot(p.x - mid.x, p.y - mid.y);
      if (d < far && fits(p.x, p.y)) [best, far] = [p, d];
    }
  return best;
}
