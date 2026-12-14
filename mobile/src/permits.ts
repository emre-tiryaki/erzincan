import { streetWorks, type ServerData, type Work } from './neighborhood.ts';
import type { Road } from './shared.ts';

export type LatLng = [number, number]; // [lat, lng], like the road lines

// Synthetic permitted excavation areas, one per street scenario: the street's extent plus ~20 m.
// shortcut: rectangles, not real permit drawings; replace when permits come from an agency feed.
const rect = (lat1: number, lat2: number, lng1: number, lng2: number): LatLng[] => [
  [lat1, lng1],
  [lat1, lng2],
  [lat2, lng2],
  [lat2, lng1],
];

export const permitAreas: { roadId: string; polygon: LatLng[] }[] = [
  { roadId: 'fevzi-pasa-caddesi', polygon: rect(39.7454, 39.747, 39.491, 39.5042) },
  { roadId: 'ordu-caddesi', polygon: rect(39.7466, 39.7653, 39.4906, 39.4934) },
  { roadId: 'halitpasa-caddesi', polygon: rect(39.7464, 39.7474, 39.4838, 39.4914) },
  { roadId: '13-subat-caddesi', polygon: rect(39.7359, 39.7469, 39.4883, 39.4914) },
];

// A point on Fevzi Paşa Caddesi, so the stage demo does not depend on GPS.
export const demoLocation: LatLng = [39.74603, 39.50055];

// Ray casting: count polygon edges crossed by a ray from the point.
export function pointInPolygon([y, x]: LatLng, polygon: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export interface Permit {
  road: Road;
  work: Work;
}

// The registered work at a location: the one being dug now, else the next planned. Null if none.
export function checkPermit(point: LatLng, data: ServerData, today = new Date()): Permit | null {
  for (const area of permitAreas) {
    if (!pointInPolygon(point, area.polygon)) continue;
    const { road, works } = streetWorks(area.roadId, data, today);
    const work = works.find((w) => w.status === 'active') ?? works.find((w) => w.status === 'planned');
    if (work) return { road, work };
  }
  return null;
}
