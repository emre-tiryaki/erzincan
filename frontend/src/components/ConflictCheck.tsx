import { useState } from 'react';
import { DEPTH_CONFLICT_METERS, findDepthConflicts } from '../../../planner/src/planner.ts';
import type { Job } from '../api.ts';
import { usePlanData } from '../plan-data.tsx';

export const meters = (m = 0) => `${m.toLocaleString('tr-TR')} m`;

interface Assignment {
  roadId: string;
  jobId: string;
  startDay: number;
}

// Jobs placed on map streets: the street a job is assigned to becomes its streetId.
export function placedJobs(jobs: Job[], assignments: Assignment[]): Job[] {
  return assignments.flatMap((a) => {
    const job = jobs.find((j) => j.id === a.jobId);
    return job ? [{ ...job, streetId: a.roadId }] : [];
  });
}

export function conflictsFor(jobs: Job[], assignments: Assignment[]) {
  const conflicts = findDepthConflicts(placedJobs(jobs, assignments));
  const of = (a: Assignment) =>
    conflicts.filter((c) => c.streetId === a.roadId && (c.jobId === a.jobId || c.withJobId === a.jobId));
  return { conflicts, of };
}

// Red/green depth check per assigned job; a red one explains itself on click. Advice only, AYKOME decides.
export function ConflictCheck({ assignments, jobs: allJobs }: { assignments: Assignment[]; jobs?: Job[] }) {
  const { jobs: scopedJobs } = usePlanData();
  const jobs = allJobs ?? scopedJobs;
  const [open, setOpen] = useState<string | null>(null);
  const { of } = conflictsFor(jobs, assignments);
  const byId = (id: string) => jobs.find((j) => j.id === id)!;

  return (
    <div className="glass flex w-80 flex-col gap-2 rounded-lg border border-outline-variant bg-surface/90 p-3 shadow-card backdrop-blur-md">
      <h2 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Çakışma kontrolü</h2>
      {assignments.length === 0 ? (
        <p className="text-body-sm text-on-surface-variant">Henüz atanmış iş yok. Bir sokağa iş atayın.</p>
      ) : (
        <ul aria-label="Çakışma kontrolü" className="flex flex-col gap-1">
          {assignments.map((a) => {
            const key = `${a.roadId}:${a.jobId}`;
            const job = byId(a.jobId);
            const found = of(a);
            return (
              <li key={key} className="flex flex-col gap-1">
                {found.length ? (
                  <button
                    type="button"
                    aria-expanded={open === key}
                    onClick={() => setOpen(open === key ? null : key)}
                    className="flex items-center justify-between gap-2 rounded bg-danger-tint px-2 py-1 text-left text-body-sm text-danger-text"
                  >
                    <span className="truncate">{job.type}</span>
                    <span className="shrink-0 font-medium">Çakışma riski</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded bg-success-tint px-2 py-1 text-body-sm text-success-text">
                    <span className="truncate">{job.type}</span>
                    <span className="shrink-0 font-medium">Uygun</span>
                  </div>
                )}
                {open === key && (
                  <ConflictNote conflicts={found} jobs={jobs} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ConflictNote({ conflicts, jobs }: { conflicts: ReturnType<typeof findDepthConflicts>; jobs: Job[] }) {
  const byId = (id: string) => jobs.find((j) => j.id === id)!;
  return (<p role="note" className="rounded border border-outline-variant px-2 py-1 text-body-sm">
                    {conflicts.map((c) => {
                      const [x, y] = [byId(c.jobId), byId(c.withJobId)];
                      return (
                        <span key={c.jobId + c.withJobId} className="block">
                          {x.type} ({meters(x.depthMeters)}) ile {y.type} ({meters(y.depthMeters)}) arasında{' '}
                          {meters(c.gapMeters)} var.
                        </span>
                      );
                    })}
                    Güvenli fark {meters(DEPTH_CONFLICT_METERS)}. Bu bir öneridir; karar AYKOME'nindir.
                  </p>);
}
