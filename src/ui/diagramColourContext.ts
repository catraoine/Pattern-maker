import { createContext } from 'react';
import type { MyFabric } from '../engine/fabrics';
import { printOf } from '../engine/prints';
import { colourHex, shopFabric } from '../engine/shopFabrics';

/** The garment's colour, for the sewing drawings' right side (Cat's colour by side, Dec 5). Set once where the pattern
 *  is shown, so every drawing under it, Sewing mode's too, takes the same colour. Left out, a warm stone. Its own small
 *  file, so the app's first load doesn't carry the drawings to know it. */
export const DiagramColour = createContext<string | undefined>(undefined);

/** The one colour a fabric can lend the drawings: none for a print or a photo of your own cloth, whose one saved colour
 *  isn't what the cloth looks like (the sketch draws those in their own colours instead, as FabricFill does). */
export const drawingColour = (f: MyFabric | undefined): string | undefined => {
  const print = printOf(f);
  return f?.photo || (print && print !== 'plain') || shopFabric(f?.shop)?.print ? undefined : colourHex(f);
};
