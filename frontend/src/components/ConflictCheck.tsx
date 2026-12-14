import { useState } from 'react';
import { DEPTH_CONFLICT_METERS, findDepthConflicts } from '../../../planner/src/planner.ts';
import type { Job } from '../api.ts';
import type { DepthConflict } from '../../../shared/types.ts';
import { usePlanData } from '../plan-data.tsx';

export const meters = (m = 0) => `${m.toLocaleString('tr-TR')} m`;

// Which two lines are too close and by how much. Advice only, AYKOME decides.
export function ConflictNote({ conflicts, jobs }: { conflicts: DepthConflict[]; jobs: Job[] }) {
  const byId = (id: string) => jobs.find((j) => j.id === id)!;
  return (
    <p role="note" className="rounded border border-outline-variant px-2 py-1 text-body-sm">
      {conflicts.map((c) => {
        const [x, y] = [byId(c.jobId), byId(c.withJobId)];
        return (
          <span key={c.jobId + c.withJobId} className="block">
            {x.type} ({meters(x.depthMeters)}) ile {y.type} ({meters(y.depthMeters)}) arasında {meters(c.gapMeters)}{' '}
            var.
          </span>
        );
      })}
      Güvenli fark {meters(DEPTH_CONFLICT_METERS)}. Bu bir öneridir; karar AYKOME'nindir.
    </p>
  );
}

// Red/green depth check of every recorded line; a red one explains itself on click. Advice only, AYKOME decides.
export function ConflictCheck() {
  const { jobs, futureJobs, streets } = usePlanData();
  const all = [...jobs, ...futureJobs];
  const lines = all.filter((j) => !j.finalAsphalt && j.depthMeters !== undefined);
  const conflicts = findDepthConflicts(lines);
  const [open, setOpen] = useState<string | null>(null);
  const streetName = (id: string) => streets.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="glass flex max-h-[60vh] w-80 flex-col gap-2 overflow-y-auto rounded-lg border border-outline-variant bg-surface/90 p-3 shadow-card backdrop-blur-md">
      <h2 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Çakışma kontrolü</h2>
      {lines.length === 0 ? (
        <p className="text-body-sm text-on-surface-variant">Henüz kayıtlı iş yok. Haritadan bir sokağa iş ekleyin.</p>
      ) : (
        <ul aria-label="Çakışma kontrolü" className="flex flex-col gap-1">
          {lines.map((job) => {
            const found = conflicts.filter((c) => c.jobId === job.id || c.withJobId === job.id);
            const label = (
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{job.type}</span>
                <span className="truncate text-label-sm opacity-80">{streetName(job.streetId)}</span>
              </span>
            );
            return (
              <li key={job.id} className="flex flex-col gap-1">
                {found.length ? (
                  <button
                    type="button"
                    aria-expanded={open === job.id}
                    onClick={() => setOpen(open === job.id ? null : job.id)}
                    className="flex items-center justify-between gap-2 rounded bg-danger-tint px-2 py-1 text-left text-body-sm text-danger-text"
                  >
                    {label}
                    <span className="shrink-0 font-medium">Çakışma riski</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded bg-success-tint px-2 py-1 text-body-sm text-success-text">
                    {label}
                    <span className="shrink-0 font-medium">Uygun</span>
                  </div>
                )}
                {open === job.id && <ConflictNote conflicts={found} jobs={all} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
