import { motion } from 'motion/react';
import { agencyName, type Plan } from '../api.ts';
import { usePlanData } from '../plan-data.tsx';
import { depthLabel, jobIcon, jobTone, toneClass, type Tone } from '../format.ts';
import { Badge, Icon } from './ui.tsx';

const spring = { type: 'spring', bounce: 0, duration: 0.5 } as const;
// Dashed edge and striped fill: a separate dig outside the coordinated plan.
export const futureBar =
  'border-2 border-dashed border-on-surface/60 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(255_255_255/0.35)_6px_12px)]';
const pct = (day: number, span: number) => `${(day / span) * 100}%`;

type Props = {
  plan: Pick<Plan, 'jobs'>;
  span: number;
  ghost?: Plan; // the initial plan, drawn faded behind the bars
  tone?: (jobId: string) => Tone | undefined; // overrides the job's own color
  marker?: { day: number; label: string };
  compact?: boolean;
  showFuture?: boolean; // draw later dated jobs missing from the plan at their plannedDay (plan page only)
};

// Gantt-style timeline. Rows follow the job list order so bars slide sideways when the plan changes.
export function Gantt({ plan, span, ghost, tone, marker, compact = false, showFuture = false }: Props) {
  const { jobs, futureJobs, agencies } = usePlanData();
  const step = compact ? 5 : span > 24 ? 2 : 1;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  const cols = compact ? 'grid-cols-[124px_1fr]' : 'grid-cols-[240px_1fr]';

  return (
    <div className="flex flex-col" role="table" aria-label="Zaman çizelgesi">
      <div className={`grid ${cols} items-end border-b border-outline-variant pb-2`} role="row">
        <span className="pr-4 text-label-sm tracking-wide text-on-surface-variant uppercase" role="columnheader">
          {compact ? '' : 'İş Kalemi'}
        </span>
        <div className={`relative ${marker && !compact ? 'h-12' : 'h-5'}`} role="columnheader" aria-label="Günler">
          {marker && !compact && (
            <motion.span
              className="absolute top-0 -translate-x-1/2 rounded-full border border-outline-variant bg-danger-tint px-2 py-0.5 text-label-sm whitespace-nowrap text-danger-text"
              initial={false}
              animate={{ left: pct(marker.day, span) }}
              transition={spring}
            >
              {marker.label}
            </motion.span>
          )}
          {ticks.map((d) => (
            <span
              key={d}
              className={`absolute bottom-0 -translate-x-1/2 text-label-sm tabular-nums ${
                marker?.day === d ? 'text-danger' : 'text-on-surface-variant'
              }`}
              style={{ left: pct(d, span) }}
            >
              {d}
            </span>
          ))}
        </div>
      </div>

      <div className="relative flex flex-col divide-y divide-outline-variant">
        <div className={`pointer-events-none absolute inset-0 grid ${cols}`} aria-hidden="true">
          <div />
          <div className="relative h-full">
            {ticks.map((d) => (
              <div key={d} className="absolute inset-y-0 border-l border-outline-variant/60" style={{ left: pct(d, span) }} />
            ))}
            {marker && (
              <motion.div
                className="absolute inset-y-0 z-10 border-l-2 border-dashed border-danger"
                initial={false}
                animate={{ left: pct(marker.day, span) }}
                transition={spring}
              />
            )}
          </div>
        </div>

        {[...jobs, ...futureJobs].map((job) => {
          const later = showFuture && job.plannedDay != null && !plan.jobs.some((x) => x.jobId === job.id);
          const s = later
            ? { startDay: job.plannedDay!, endDay: job.plannedDay! + job.durationDays }
            : plan.jobs.find((x) => x.jobId === job.id);
          const g = ghost?.jobs.find((x) => x.jobId === job.id);
          if (!s) return null;
          const t = tone?.(job.id) ?? jobTone(job);
          const frac = (s.endDay - s.startDay) / span;
          const wide = !compact && frac > 0.1; // room for the day range inside the bar
          const named = !compact && frac > 0.18; // room for the name too
          const nearEnd = s.endDay / span > (compact ? 0.75 : 0.85); // put an outside label on the left so it stays in the card
          const range = `${s.startDay}–${s.endDay}`;
          return (
            <div
              key={job.id}
              role="row"
              aria-label={`${job.type}: gün ${range}`}
              className={`relative grid ${cols} items-center ${compact ? 'min-h-[44px] py-1.5' : 'min-h-[76px] py-4'}`}
            >
              <div className="flex min-w-0 items-center gap-2 pr-4" role="rowheader">
                {!compact && (
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${toneClass[jobTone(job)].tint}`}>
                    <Icon name={jobIcon(job)} className="text-[18px]" />
                  </div>
                )}
                <div className="flex min-w-0 flex-col">
                  <span className={`flex items-center gap-1.5 ${compact ? 'text-label-sm' : 'text-title-md'}`}>
                    <span className="truncate">{job.type}</span>
                    {!compact && job.urgent && <Badge tone="danger">Acil</Badge>}
                    {!compact && job.finalAsphalt && <Badge tone="success">Son iş</Badge>}
                    {later && <Badge>İleri tarihli · ayrı kazı</Badge>}
                  </span>
                  {!compact && (
                    <span className="truncate text-body-sm text-on-surface-variant" title={agencyName(job, agencies)}>
                      {depthLabel[job.depth]} · {agencyName(job, agencies)}
                    </span>
                  )}
                </div>
              </div>

              <div className={`relative flex items-center ${compact ? 'h-6' : 'h-10'}`} role="cell">
                {g && (
                  <div
                    className="absolute h-9 rounded border border-dashed border-outline bg-surface-variant/60 opacity-60"
                    style={{ left: pct(g.startDay, span), width: pct(g.endDay - g.startDay, span) }}
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  className={`absolute z-10 flex items-center justify-between gap-1 overflow-visible rounded px-2 text-white shadow-control ${
                    compact ? 'h-5 rounded-sm' : 'h-9'
                  } ${toneClass[t].bar} ${later ? futureBar : ''}`}
                  initial={g ? { left: pct(g.startDay, span), width: pct(g.endDay - g.startDay, span) } : false}
                  animate={{ left: pct(s.startDay, span), width: pct(s.endDay - s.startDay, span) }}
                  transition={spring}
                >
                  {named && <span className="truncate text-label-sm">{job.type.split(' ')[0]}</span>}
                  {wide && <span className={`text-label-sm whitespace-nowrap tabular-nums ${named ? '' : 'mx-auto'}`}>{range}</span>}
                  {!wide && (
                    <span
                      className={`absolute ${nearEnd ? 'right-[calc(100%+6px)]' : 'left-[calc(100%+6px)]'} z-10 rounded-sm bg-surface px-1 text-label-sm whitespace-nowrap tabular-nums ${
                        tone?.(job.id) === 'danger' ? 'text-danger-text' : 'text-on-surface-variant'
                      }`}
                    >
                      {range}
                    </span>
                  )}
                </motion.div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
