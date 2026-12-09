import { describe, expect, it } from 'vitest';
import { COLLECTION, lookFabric } from '../collection';
import { fabricPaint, photoOff, pickFabric } from './FabricFill';
import { DEFAULT_FINISH } from '../savedWork';

// The From above film walk (Dec 6): on the Leopard Shirt Dress, after "Take the photo off", picking Linen and then White
// changed nothing: the dress stayed a grey one-way print, "LINEN, One-way".
describe('taking a house print photo off', () => {
  const leopard = lookFabric(COLLECTION.find((l) => l.id === 'leopard-shirt-dress')!.fabric);

  it('takes its one-way print and repeat with it', () => {
    expect(leopard.photo).toBeDefined();
    expect(leopard.print).toBe('oneway');
    const off = photoOff(leopard);
    expect(off.photo).toBeUndefined();
    expect(off.print).toBeUndefined();
    expect(off.motif).toBeUndefined();
  });

  it('then linen in white is drawn as white linen, not the print', () => {
    const linen = { ...photoOff(leopard), fibre: 'linen' as const, colour: 'White' };
    const paint = fabricPaint(linen, '/')!;
    expect(paint.href ?? '').not.toMatch(/oneway/);
    expect(paint.plain.toLowerCase()).not.toBe(fabricPaint({ ...linen, colour: undefined }, '/')?.plain.toLowerCase());
  });

  it("leaves the maker's own print when it is their own photo", () => {
    const own = { fibre: 'cotton' as const, print: 'oneway' as const, photo: { id: 'own-1', size: 20 } };
    expect(photoOff(own)).toEqual({ fibre: 'cotton', print: 'oneway', photo: undefined });
  });

  // Release walk FF (Dec 6): None in the fabric cards took the photo off but left the one-way print.
  it('goes with None too, print and all', () => {
    const none = pickFabric({ ...DEFAULT_FINISH, fabric: leopard }, undefined).fabric!;
    expect(none.photo).toBeUndefined();
    expect(none.print).toBeUndefined();
    expect(none.motif).toBeUndefined();
  });
});
