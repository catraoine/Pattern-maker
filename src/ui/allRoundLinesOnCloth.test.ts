import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { material } from './allRoundMesh';

// Jan 1: a seam along the outline (a side seam seen from the side) spilled a few pixels past the cloth onto the window,
// a grey fringe down the barrel trouser's leg and pale specks beside the gown's back side seam. The lines draw only where
// a surface has marked the stencil, so every surface must mark it.
describe('the surfaces in All round', () => {
  it('mark the pixels they cover, for the lines drawn on them', () => {
    for (const mode of ['matte', 'gloss', 'satin', 'pile'] as const) {
      const m = material(mode);
      expect(m.stencilWrite).toBe(true);
      expect(m.stencilFunc).toBe(THREE.AlwaysStencilFunc);
      expect(m.stencilZPass).toBe(THREE.ReplaceStencilOp);
      expect(m.stencilRef).toBe(255);
    }
  });
});
