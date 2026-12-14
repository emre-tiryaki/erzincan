import { findDepthConflicts } from '../../../planner/src/planner.ts';
import type { Job } from '../api.ts';
import type { DepthConflict } from '../../../shared/types.ts';

// A street cut as a block of soil, in meters: x along the street, width across it, depth below the asphalt.
export const BLOCK = { length: 30, width: 12, depth: 3 };

const COLORS: Record<string, string> = {
  'icme-suyu': '#2F80ED',
  kanalizasyon: '#8B5E3C',
  'dogalgaz-ariza': '#F2C94C',
  elektrik: '#F2994A',
  fiber: '#9B51E0',
};

export interface Pipe {
  job: Job;
  depth: number; // centre of the pipe below the surface
  x: number; // position across the street
  radius: number;
  color: string;
  planned: boolean; // assigned to this street on the map
  conflicts: DepthConflict[];
}

// Every line under the street (the asphalt is the surface itself), spread across the street's width.
export function streetModel(jobs: Job[], plannedJobIds: string[]): { pipes: Pipe[] } {
  const lines = jobs.filter((j) => !j.finalAsphalt && j.depthMeters !== undefined);
  const onStreet = lines.map((j) => ({ ...j, streetId: 'model' }));
  const conflicts = findDepthConflicts(onStreet);
  const step = (BLOCK.width - 2) / Math.max(1, lines.length - 1);
  return {
    pipes: lines.map((job, i) => ({
      job,
      depth: job.depthMeters!,
      x: -(BLOCK.width - 2) / 2 + i * step,
      radius: job.depth === 'deep' ? 0.35 : 0.12,
      color: COLORS[job.id] ?? '#8E8E93',
      planned: plannedJobIds.includes(job.id),
      conflicts: conflicts.filter((c) => c.jobId === job.id || c.withJobId === job.id),
    })),
  };
}
