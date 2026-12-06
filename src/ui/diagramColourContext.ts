import { createContext } from 'react';

/** The garment's colour, for the sewing drawings' right side (Cat's colour by side, Dec 5). Set once where the pattern
 *  is shown, so every drawing under it, Sewing mode's too, takes the same colour. Left out, a warm stone. Its own small
 *  file, so the app's first load doesn't carry the drawings to know it. */
export const DiagramColour = createContext<string | undefined>(undefined);
