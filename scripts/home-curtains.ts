// A cutting plan for one curtain or sheer panel under a sloped or straight top, from the window's own numbers (Product:
// Build the home collection, Dec 5 2026). The app's version of cut_plan.py, until the window screens are built.
// Run: npx vite-node scripts/home-curtains.ts <run> <rise> <high> [spacing] [fullness]
// (a straight top is a rise of 0; all numbers in cm, measured from the floor).
import { CURTAIN_DEFAULT, planCurtain, slope } from '../src/engine/home/curtains';

const [run, rise, high, spacing, fullness] = process.argv.slice(2).map(Number);
if (!run || Number.isNaN(rise) || !high) throw new Error('Usage: vite-node scripts/home-curtains.ts <run> <rise> <high> [spacing] [fullness]');
const make = { ...CURTAIN_DEFAULT, ...(spacing ? { spacing } : {}), ...(fullness ? { fullness } : {}) };
const plan = planCurtain(slope(run, rise, high), make);
const f = (n: number) => n.toFixed(1).padStart(8);
console.log(`${plan.pleats.length} pleats, ${make.spacing * make.fullness} cm of flat fabric each (${plan.fold} in the fold)\n`);
console.log('Pleat   across   anchor     drop      cut');
for (const p of plan.pleats) console.log(`P${String(p.n).padEnd(4)}${f(p.x)}${f(p.anchor)}${f(p.drop)}${f(p.cut)}`);
console.log('\nFlat cutting line (across from the far edge, height above the raw hem edge)');
for (const c of plan.cuttingLine) console.log(`${f(c.across)}${f(c.height)}   ${c.note}`);
console.log(`\nFlat width ${plan.flatWidth.toFixed(0)} cm in ${plan.drops.length} fabric widths of ${make.fabricWidth} cm, ${plan.metres.toFixed(2)} m before repeat and spare.`);
for (const s of plan.seams) console.log(`Join at ${s.across.toFixed(0)} cm: ${s.inFold ? 'hidden in a fold' : 'NOT in a fold, move it'}`);
