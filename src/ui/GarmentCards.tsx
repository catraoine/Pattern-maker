import type { ReactNode } from 'react';
import type { Garment } from '../measurements';
import { MakePic } from './MakePic';

// The garment title and its drop-down as drawing cards (Cat, Dec 5: "This could be a drawing card? As well as all the
// drop down menu"): the garment drawn in calico on a small chalk card beside its name, and each way on from it a chalk
// card with its own drawing, two by two. The drawings are in the same calico and ink as What to make's.

const EDGE = { fill: '#efe6d2', stroke: '#1d1a17', strokeWidth: 1.2, strokeLinejoin: 'round' as const };
const SEAM = { fill: 'none', stroke: '#2a2622', strokeWidth: 0.6 };

function Card({ children }: { children: ReactNode }) {
  return (
    <span className="chalk-card" aria-hidden="true">
      {children}
    </span>
  );
}

const Pic = ({ children }: { children: ReactNode }) => (
  <svg className="chalk-card-pic" viewBox="0 0 40 48">
    {children}
  </svg>
);

/** The garment's own drawing on a chalk card, for the title. */
export function GarmentCard({ garment }: { garment: Garment }) {
  return (
    <Card>
      <MakePic garment={garment} />
    </Card>
  );
}

/** The drawings for the drop-down's ways on: a new garment (a dashed outline with a plus), the collection (the Black
 *  Vest), a photo (a camera) and Saved patterns (two pattern sheets). */
export const WAY_PICS: Record<'new' | 'collection' | 'photo' | 'saved', ReactNode> = {
  new: (
    <Card>
      <Pic>
        <path d="M13 8 L27 8 L29 16 L33 42 L7 42 L11 16 Z" fill="rgba(239,230,210,.55)" stroke="#6b6152" strokeWidth="1" strokeDasharray="3 2.5" />
        <path d="M20 21 L20 33 M14 27 L26 27" stroke="#1d1a17" strokeWidth="1.4" />
      </Pic>
    </Card>
  ),
  collection: (
    <Card>
      <Pic>
        <path d="M14 6 L20 13 L26 6 L31 8 L30 18 Q29 22 31 27 L32 42 L8 42 L9 27 Q11 22 10 18 L9 8 Z" {...EDGE} />
        <path d="M20 13 L20 42" {...SEAM} />
        <circle cx="21.5" cy="20" r=".8" fill="#2a2622" />
        <circle cx="21.5" cy="27" r=".8" fill="#2a2622" />
        <circle cx="21.5" cy="34" r=".8" fill="#2a2622" />
        <rect x="17.5" y="7.5" width="5" height="3" fill="#1d1a17" />
      </Pic>
    </Card>
  ),
  photo: (
    <Card>
      <Pic>
        <rect x="5" y="15" width="30" height="21" rx="3" {...EDGE} />
        <path d="M14 15 L16 11 L24 11 L26 15" {...EDGE} />
        <circle cx="20" cy="25.5" r="6" {...EDGE} />
        <circle cx="20" cy="25.5" r="3.2" {...SEAM} />
        <rect x="29" y="18" width="3" height="2" fill="#2a2622" />
      </Pic>
    </Card>
  ),
  saved: (
    <Card>
      <Pic>
        <rect x="11" y="8" width="22" height="30" {...EDGE} transform="rotate(6 22 23)" />
        <rect x="7" y="10" width="22" height="30" {...EDGE} />
        <path d="M11 16 L25 16 M11 34 L20 34 M11 31 L23 31" {...SEAM} />
        <path d="M13 19 L18 19 L20 28 L11 28 Z" fill="none" stroke="#6b6152" strokeWidth=".7" strokeDasharray="1.6 1.2" />
      </Pic>
    </Card>
  ),
};
