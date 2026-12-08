// The embroidery band on the Fabric tab (trimBands.ts, Cat Dec 6): none or her sheet's hemstitch, and how far above the
// sleeve's hem it sits. The sleeve's hem goes on the fabric's own finished edge (a sheet's hem), so the band lands at
// the same height on the sleeve as it sits above the sheet's hem: measure that on the sheet and pick it here.
import type { MyFabric } from '../engine/fabrics';
import { BAND_ROWS, DEFAULT_BAND } from '../engine/trimBands';
import { TestingTag } from './TestingTag';

/** The heights offered above the hem, in cm: on the hem, then the lower part of a short sleeve. */
const ABOVE = [0, 2.5, 5, 8];

/** `cuffed`: the sleeve is styled with a cuff, which a band on the fabric's edge takes the place of (garmentDrafts.ts). */
export function BandChoice({ fabric, onFabric, cuffed }: { fabric: MyFabric | undefined; onFabric: (f: MyFabric) => void; cuffed?: boolean }) {
  const band = fabric?.band;
  return (
    <div className="photosize">
      <p className="photosize-q">
        Embroidery band <TestingTag tool="trim_band" />
      </p>
      <div className="chips" role="radiogroup" aria-label="Embroidery band">
        <button type="button" role="radio" aria-checked={!band} className={band ? 'chip' : 'chip on'} onClick={() => onFabric({ ...fabric, band: undefined })}>
          None
        </button>
        <button type="button" role="radio" aria-checked={!!band} className={band ? 'chip on' : 'chip'} onClick={() => onFabric({ ...fabric, band: band ?? DEFAULT_BAND })}>
          {BAND_ROWS.hemstitch.label}
        </button>
      </div>
      {band && (
        <>
          <p className="photosize-q">Above the sleeve hem</p>
          <div className="chips" role="radiogroup" aria-label="Above the sleeve hem">
            {ABOVE.map((cm) => (
              <button key={cm} type="button" role="radio" aria-checked={band.above === cm} className={band.above === cm ? 'chip on' : 'chip'} onClick={() => onFabric({ ...fabric, band: { ...band, above: cm } })}>
                {cm} cm
              </button>
            ))}
          </div>
          <p className="muted small">Cut each sleeve with its hem on your fabric's hemmed edge. The band sits as far above it as it does on the fabric.</p>
          {/* Said here, or the cuff picked on Style just went missing from the pattern without a word (Dec 6). */}
          {cuffed && <p className="muted small">The band takes the place of the cuff, so the sleeves are cut without one.</p>}
        </>
      )}
    </div>
  );
}
