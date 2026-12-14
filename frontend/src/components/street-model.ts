import { findDepthConflicts } from '../../../planner/src/planner.ts';
import type { Job } from '../api.ts';
import type { DepthConflict } from '../../../shared/types.ts';

// A street cut as a block of soil, in meters: x along the street, width across it, depth below the asphalt.
export const BLOCK = { length: 30, width: 12, depth: 3 };

// Colour by job type, so a line looks the same whatever id the database gave it.
const COLORS: Record<string, string> = {
  'İçme suyu hattı': '#2F80ED',
  'Kanalizasyon hattı': '#8B5E3C',
  'Doğalgaz arıza onarımı': '#F2C94C',
  'Elektrik kablosu': '#F2994A',
  'Fiber hat': '#9B51E0',
  'Fiber hat genişletme': '#9B51E0',
};

export interface Pipe {
  job: Job;
  depth: number; // centre of the pipe below the surface
  x: number; // position across the street
  radius: number;
  color: string;
  future: boolean; // a later dated job, dug on its own day
  conflicts: DepthConflict[];
}

// The lines recorded on one street (the asphalt is the surface itself), spread across the street's width.
export function streetModel(jobs: Job[]): { pipes: Pipe[] } {
  const lines = jobs.filter((j) => !j.finalAsphalt && j.depthMeters !== undefined);
  const conflicts = findDepthConflicts(lines);
  const step = (BLOCK.width - 2) / Math.max(1, lines.length - 1);
  return {
    pipes: lines.map((job, i) => ({
      job,
      depth: job.depthMeters!,
      x: -(BLOCK.width - 2) / 2 + i * step,
      radius: job.depth === 'deep' ? 0.35 : 0.12,
      color: COLORS[job.type] ?? '#8E8E93',
      future: job.plannedDay !== undefined,
      conflicts: conflicts.filter((c) => c.jobId === job.id || c.withJobId === job.id),
    })),
  };
}
