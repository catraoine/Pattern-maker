// The kids basic blocks as DXF files for CLO's kid bodies (Product: Build the kids collection, Nov 29 2026): every size in
// CLO's kids table from age 3 to 10, one file per block. Run: npx vite-node scripts/kids-blocks.ts <kids size table csv> <out folder>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { toDxf } from '../src/engine/dxf';
import { KidSize, kidBlocks } from '../src/engine/kidsBlocks';

const [table, out] = process.argv.slice(2);
if (!table || !out) throw new Error('Usage: vite-node scripts/kids-blocks.ts <clo-kids-sizes.csv> <out folder>');
const [head, ...rows] = readFileSync(table, 'utf8').trim().split(/\r?\n/).map((l) => l.split(','));
// Ages 3 to 10: toddler 3 to 6, then girls and boys 7, 8 and 10 (the table has no 9). Age 2 waits on its numbers.
const WANTED = /^(Kid_[3-6]|Girl_R_(7|8|10)|Boy_R_(7|8|10))$/;
mkdirSync(out, { recursive: true });
const date = new Date().toISOString().slice(0, 10);
for (const row of rows) {
  const size = row[1];
  if (!WANTED.test(size)) continue;
  const k = Object.fromEntries(head.slice(2).map((c, i) => [c, Number(row[i + 2])])) as unknown as KidSize;
  const b = kidBlocks(k);
  const files = { top: [...b.top.pieces, ...b.sleeve.pieces], skirt: b.skirt.pieces, trouser: b.trouser.pieces, dress: [...b.dress.pieces, ...b.sleeve.pieces] };
  for (const [block, pieces] of Object.entries(files)) {
    writeFileSync(join(out, `${size}-${block}.dxf`), toDxf(pieces, { style: `Kids ${block} block`, size, date }));
  }
  console.log(size, 'done');
}
