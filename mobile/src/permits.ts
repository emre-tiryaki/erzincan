import { streetWorks, type ServerData, type Work } from './neighborhood.ts';
import type { Road } from './shared.ts';

export type LatLng = [number, number]; // [lat, lng], like the road lines

export function permitExampleLocation(data: ServerData): LatLng | undefined {
  const polygon = data.permitAreas.find((entry) => data.plans.some(({ road }) => road.id === entry.roadId))?.polygon;
  if (!polygon?.length) return undefined;
  return [polygon.reduce((sum, p) => sum + p[0], 0) / polygon.length, polygon.reduce((sum, p) => sum + p[1], 0) / polygon.length];
}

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
  for (const area of data.permitAreas) {
    if (!data.roads.some((road) => road.id === area.roadId)) continue;
    if (!pointInPolygon(point, area.polygon)) continue;
    const { road, works } = streetWorks(area.roadId, data, today);
    const work = works.find((w) => w.status === 'active') ?? works.find((w) => w.status === 'planned');
    if (work) return { road, work };
  }
  return null;
}
