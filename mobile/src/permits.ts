import { streetWorks, type ServerData, type StreetWorks, type Work } from './neighborhood.ts';
import type { LatLng, Street } from './shared.ts';

export type { LatLng };

// A street's permitted excavation area: everything within this distance of its line in the database.
export const PERMIT_BUFFER_M = 20;

const M_PER_DEG_LAT = 111_320;

// Distance in metres from a point to a segment, on a local flat projection (fine at street scale).
function segmentDistance([lat, lng]: LatLng, [lat1, lng1]: LatLng, [lat2, lng2]: LatLng): number {
  const kx = M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);
  const ky = M_PER_DEG_LAT;
  const [ax, ay, bx, by] = [(lng1 - lng) * kx, (lat1 - lat) * ky, (lng2 - lng) * kx, (lat2 - lat) * ky];
  const [dx, dy] = [bx - ax, by - ay];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

export function distanceToStreet(point: LatLng, street: Street): number {
  let best = Infinity;
  for (const line of street.lines) {
    for (let i = 0; i < line.length; i++) {
      best = Math.min(best, segmentDistance(point, line[i], line[Math.min(i + 1, line.length - 1)]));
    }
  }
  return best;
}

// Streets nearest first, each with its distance from the point.
export const byDistance = (streets: StreetWorks[], point: LatLng): StreetWorks[] =>
  streets
    .map((s) => ({ ...s, distance: distanceToStreet(point, s.road) }))
    .sort((a, b) => a.distance - b.distance || 0); // || 0: two streets without geometry (Infinity - Infinity)

export interface Permit {
  road: Street;
  work: Work;
}

// The registered work at a location, on the nearest street with works within the buffer:
// the one being dug now, else the next planned. Null if none.
export function checkPermit(point: LatLng, data: ServerData, today = new Date()): Permit | null {
  let best: { permit: Permit; distance: number } | null = null;
  for (const street of data.streets) {
    const distance = distanceToStreet(point, street);
    if (distance > PERMIT_BUFFER_M || (best && distance >= best.distance)) continue;
    const { road, works } = streetWorks(street.id, data, today);
    const work = works.find((w) => w.status === 'active') ?? works.find((w) => w.status === 'planned');
    if (work) best = { permit: { road, work }, distance };
  }
  return best?.permit ?? null;
}
