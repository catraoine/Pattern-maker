// The Sew room's window follows the visitor's own clock (Cat picked 2B, Dec 24): the day sky from 6 am to 6 pm, the
// night sky with its moon, stars and lit skyline the rest of the time. Only the Sew pictures have a night version.
const NIGHT: Record<string, string> = {
  '/rooms/sew.webp': '/rooms/sew-night.webp',
  '/rooms/sew-tall.webp': '/rooms/sew-tall-night.webp',
  '/rooms/sew-wide.webp': '/rooms/sew-wide-night.webp',
};

export function isNight(d = new Date()): boolean {
  const h = d.getHours();
  return h < 6 || h >= 18;
}

/** The room picture for this hour: its night version after dark, where it has one. */
export function atHour(src: string, d = new Date()): string {
  return isNight(d) ? (NIGHT[src] ?? src) : src;
}

/** The last hour of day, 5 to 6 pm on the visitor's clock: every room takes a low warm amber-green light (Cat's 4A, Dec 25,
 *  after Gattaca), before the night sky comes at 6. A class for the room's frame, or nothing. */
export function duskClass(d = new Date()): string {
  return d.getHours() === 17 ? ' room-dusk' : '';
}
