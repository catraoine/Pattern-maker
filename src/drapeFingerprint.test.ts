// The split of drape/garment.ts (plan from the Nov 10 review): moving code without changing it must sew every design to
// the same numbers to the last digit. This sews a fixed set of designs and writes a fingerprint of everything All round
// draws for each (points, seams, buttons, shading, fit map, quality verdict) to FINGERPRINT_OUT; comparing two runs
// shows any design that changed. Runs only with FINGERPRINT_OUT set. FINGERPRINT_SET=quick sews about 40 designs.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { drapeDesign, optionDesigns, randomDesign, type SweepDesign } from './drapeSweep';
import { rng } from './engine/randomBodies';
import { EXAMPLE_BODY, type FormKind, type MeasurementValues } from './measurements';
import { UNUSUAL_BODIES } from './engine/unusualBodies';

const OUT = process.env.FINGERPRINT_OUT;
const QUICK = process.env.FINGERPRINT_SET === 'quick';
const SHARD = (process.env.FINGERPRINT_SHARD ?? '0/1').split('/').map(Number);

function fingerprint(v: unknown): string {
  const h = createHash('sha256');
  const walk = (x: unknown): void => {
    if (x === undefined) return void h.update('u');
    if (x === null) return void h.update('n');
    if (ArrayBuffer.isView(x)) {
      h.update(x.constructor.name);
      const b = x as unknown as { buffer: ArrayBuffer; byteOffset: number; byteLength: number };
      return void h.update(new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
    }
    if (typeof x === 'number') return void h.update(`#${Object.is(x, -0) ? '-0' : String(x)}`);
    if (typeof x !== 'object') return void h.update(`${typeof x}:${String(x)}`);
    if (Array.isArray(x)) {
      h.update('[');
      x.forEach(walk);
      return void h.update(']');
    }
    h.update('{');
    for (const k of Object.keys(x as object).sort()) {
      h.update(k);
      walk((x as Record<string, unknown>)[k]);
    }
    h.update('}');
  };
  walk(v);
  return h.digest('hex').slice(0, 24);
}

function designs(): { key: string; d: SweepDesign; values: MeasurementValues; form?: FormKind }[] {
  const bodies: [string, MeasurementValues][] = [['example', EXAMPLE_BODY], ['small', UNUSUAL_BODIES['very small']], ['large', UNUSUAL_BODIES['very large']]];
  const opts = optionDesigns();
  const r = rng(20261207);
  const mixed = Array.from({ length: 40 }, (_, i) => ({ key: `mixed ${i + 1}`, design: randomDesign(r) }));
  const out: { key: string; d: SweepDesign; values: MeasurementValues; form?: FormKind }[] = [];
  if (QUICK) {
    const pickEvery = Math.ceil(opts.length / 30);
    for (const o of opts.filter((_, i) => i % pickEvery === 0)) out.push({ key: `${o.key} | example`, d: o.design, values: EXAMPLE_BODY });
    for (const m of mixed.slice(0, 10)) out.push({ key: `${m.key} | large`, d: m.design, values: bodies[2][1] });
    return out;
  }
  for (const [b, values] of bodies) {
    for (const o of opts) {
      out.push({ key: `${o.key} | ${b}`, d: o.design, values });
      if (b === 'example') out.push({ key: `${o.key} | ${b} | silk`, d: { ...o.design, fibre: 'silk' }, values });
    }
    for (const m of mixed) out.push({ key: `${m.key} | ${b}`, d: m.design, values });
  }
  for (const m of mixed.filter((x) => x.design.garment !== 'skirt').slice(0, 10)) out.push({ key: `${m.key} | menswear`, d: m.design, values: EXAMPLE_BODY, form: 'menswear' });
  return out;
}

describe.skipIf(!OUT)('drape fingerprints', () => {
  it('sews the fixed set and writes each design\'s fingerprint', () => {
    const all = designs().filter((_, i) => i % SHARD[1] === SHARD[0]);
    const prints: Record<string, string> = {};
    for (const x of all) {
      try {
        prints[x.key] = fingerprint(drapeDesign(x.d, x.values, x.form ?? 'womenswear'));
      } catch (e) {
        prints[x.key] = `throws: ${String(e).slice(0, 200)}`;
      }
    }
    writeFileSync(OUT!, JSON.stringify(prints, null, 1) + '\n');
    expect(Object.keys(prints).length).toBe(all.length);
  }, 6 * 60 * 60_000);
});
