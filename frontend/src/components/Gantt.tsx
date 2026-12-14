import { motion } from 'motion/react';
import { agencyName, streetName, type Plan } from '../api.ts';
import { usePlanData } from '../plan-data.tsx';
import { shortDayDate } from '../demo-date.ts';
import { depthLabel, jobIcon, jobTone, toneClass, type Tone } from '../format.ts';
import { Badge, Icon } from './ui.tsx';

const spring = { type: 'spring', bounce: 0, duration: 0.5 } as const;
// Dashed edge and striped fill: a separate dig outside the coordinated plan.
export const futureBar =
  'border-2 border-dashed border-on-surface/60 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(255_255_255/0.35)_6px_12px)]';
export const DAY_PX = 30; // full chart: fixed width per day, scrolls sideways on long plans

type Props = {
  plan: Pick<Plan, 'jobs'>;
  span: number;
  ghost?: Plan; // the initial plan, drawn faded behind the bars
  tone?: (jobId: string) => Tone | undefined; // overrides the job's own color
  marker?: { day: number; label: string };
  compact?: boolean;
  showFuture?: boolean; // draw later dated jobs missing from the plan at their plannedDay (plan page only)
  streetId?: string; // only this street's rows; all streets when empty
};

// Gantt-style timeline. Rows follow the job list order so bars slide sideways when the plan changes.
export function Gantt({ plan, span, ghost, tone, marker, compact = false, showFuture = false, streetId }: Props) {
  const { jobs, futureJobs, agencies, streets, startDate } = usePlanData();
  const step = compact ? 5 : 7;
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => i * step);
  // compact cards keep percentages so they fit; the full chart uses pixels
  const x = (day: number) => (compact ? `${(day / span) * 100}%` : day * DAY_PX);
  const cols = compact ? 'grid-cols-[124px_1fr]' : '';
  const colWidths = compact ? undefined : { gridTemplateColumns: `240px ${span * DAY_PX}px` };
  const sticky = compact ? '' : 'sticky left-0 z-20 self-stretch bg-surface';

  const table = (
    <div className={`flex flex-col ${compact ? '' : 'w-max min-w-full'}`} role="table" aria-label="Zaman çizelgesi">
      <div className={`grid ${cols} items-end border-b border-outline-variant pb-2`} style={colWidths} role="row">
        <span className={`pr-4 text-label-sm tracking-wide text-on-surface-variant uppercase ${sticky}`} role="columnheader">
          {compact ? '' : 'İş Kalemi'}
        </span>
        <div className={`relative ${compact ? 'h-5' : marker ? 'h-16' : 'h-9'}`} role="columnheader" aria-label="Günler">
          {marker && !compact && (
            <motion.span
              className="absolute top-0 -translate-x-1/2 rounded-full border border-outline-variant bg-danger-tint px-2 py-0.5 text-label-sm whitespace-nowrap text-danger-text"
              initial={false}
              animate={{ left: x(marker.day) }}
              transition={spring}
            >
              {marker.label}
            </motion.span>
          )}
          {ticks.map((d) => (
            <span
              key={d}
              className={`absolute bottom-0 flex flex-col text-label-sm whitespace-nowrap tabular-nums ${d === 0 && !compact ? 'items-start' : '-translate-x-1/2 items-center'} ${
                marker?.day === d ? 'text-danger' : 'text-on-surface-variant'
              }`}
              style={{ left: x(d) }}
            >
              {!compact && <span>{shortDayDate(startDate, d)}</span>}
              <span>{d}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="relative flex flex-col divide-y divide-outline-variant">
        <div className={`pointer-events-none absolute inset-0 grid ${cols}`} style={colWidths} aria-hidden="true">
          <div />
          <div className="relative h-full">
            {ticks.map((d) => (
              <div key={d} className="absolute inset-y-0 border-l border-outline-variant/60" style={{ left: x(d) }} />
            ))}
            {marker && (
              <motion.div
                className="absolute inset-y-0 z-10 border-l-2 border-dashed border-danger"
                initial={false}
                animate={{ left: x(marker.day) }}
                transition={spring}
              />
            )}
          </div>
        </div>

        {[...jobs, ...futureJobs].filter((job) => !streetId || job.streetId === streetId).map((job) => {
          const later = showFuture && job.plannedDay != null && !plan.jobs.some((x) => x.jobId === job.id);
          const s = later
            ? { startDay: job.plannedDay!, endDay: job.plannedDay! + job.durationDays }
            : plan.jobs.find((x) => x.jobId === job.id);
          const g = ghost?.jobs.find((x) => x.jobId === job.id);
          if (!s) return null;
          const t = tone?.(job.id) ?? jobTone(job);
          const days = s.endDay - s.startDay;
          const wide = !compact && days * DAY_PX >= 72; // room for the day range inside the bar
          const named = !compact && days * DAY_PX >= 120; // room for the name too
          const nearEnd = s.endDay / span > (compact ? 0.75 : 0.85); // put an outside label on the left so it stays in the card
          const range = `${s.startDay}–${s.endDay}`;
          return (
            <div
              key={job.id}
              role="row"
              aria-label={`${job.type}: gün ${range}`}
              style={colWidths}
              className={`relative grid ${cols} items-center ${compact ? 'min-h-[44px] py-1.5' : 'min-h-[76px] py-4'}`}
            >
              <div className={`flex min-w-0 items-center gap-2 pr-4 ${sticky}`} role="rowheader">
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
                    <span className="truncate text-body-sm text-on-surface-variant" title={`${agencyName(job, agencies)} · ${streetName(job, streets)}`}>
                      {depthLabel[job.depth]} · {agencyName(job, agencies)} · {streetName(job, streets)}
                    </span>
                  )}
                </div>
              </div>

              <div className={`relative flex items-center ${compact ? 'h-6' : 'h-10'}`} role="cell">
                {g && (
                  <div
                    className="absolute h-9 rounded border border-dashed border-outline bg-surface-variant/60 opacity-60"
                    style={{ left: x(g.startDay), width: x(g.endDay - g.startDay) }}
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  className={`absolute z-10 flex items-center justify-between gap-1 overflow-visible rounded px-2 text-white shadow-control ${
                    compact ? 'h-5 rounded-sm' : 'h-9'
                  } ${toneClass[t].bar} ${later ? futureBar : ''}`}
                  initial={g ? { left: x(g.startDay), width: x(g.endDay - g.startDay) } : false}
                  animate={{ left: x(s.startDay), width: x(days) }}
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

  if (compact) return table;
  return (
    <div className="overflow-x-auto" role="region" aria-label="Zaman çizelgesi kaydırma alanı" tabIndex={0}>
      {table}
    </div>
  );
}
