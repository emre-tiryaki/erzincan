// Erzincan city-centre main streets, a static snapshot of OpenStreetMap data
// (© OpenStreetMap contributors, ODbL). Each street merges its OSM ways; a line is [lat, lng] points.
import data from './roads.json';

export interface Road {
  id: string;
  name: string;
  lines: [number, number][][];
}

export const roads = data as Road[];

export const roadById = (id: string | null) => roads.find((r) => r.id === id);

// A job placed on a street by the user. Synthetic: the planner still runs on the demo street.
export interface Assignment {
  roadId: string;
  jobId: string;
  startDay: number; // day index from the plan's start date
}

// Latest start day the map form offers, counted from the plan's start date.
export const MAX_START_DAY = 90;
