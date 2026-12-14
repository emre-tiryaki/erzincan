import { MAX_DELAY_DAYS } from '../../../shared/types.ts';
import { agencyName, brokenPlan, streetFinishDay, type Delay, type ReplanResult } from '../api.ts';
import { Notice, usePlanData, type Replanned } from '../plan-data.tsx';
import { go } from '../route.ts';
import { Breakpoints } from '../components/Breakpoints.tsx';
import { Gantt } from '../components/Gantt.tsx';
import { Badge, Button, Card, Icon, IconButton, PageHeader, StatCard, type StreetPick } from '../components/ui.tsx';

export function DelayPage({ replanned, street }: { replanned: Replanned; street: StreetPick }) {
  if (!replanned.result) return <Notice error={replanned.error} />;
  return <DelayImpact result={replanned.result} street={street} />;
}

function DelayImpact({ result: { impact, options }, street }: { result: ReplanResult; street: StreetPick }) {
  const { jobs, streets, plan: initial } = usePlanData();
  const waiting = options.length > 0 ? brokenPlan(options) : initial;
  const jobsOnStreet = jobs.filter((job) => job.streetId === street.value);
  const totalExtraDays = waiting.finishDay - initial.finishDay;
  const extraDays = Math.max(0, street.value
    ? streetFinishDay(waiting, jobsOnStreet) - streetFinishDay(initial, jobsOnStreet)
    : totalExtraDays);
  const finish = Math.max(...impact.jobs.map((job) => job.endDay));
  const conflictIds = new Set(impact.conflicts.flatMap(({ jobId, withJobId }) => [jobId, withJobId]));
  const isBroken = impact.conflicts.length > 0 || finish > initial.finishDay;
  const span = Math.max(finish, initial.finishDay);
  const jobName = (id: string) => jobs.find((job) => job.id === id)?.type ?? id;
  const streetId = jobs.find((job) => job.id === impact.delay.jobId)?.streetId;

  return (
    <div className="flex min-h-screen min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col gap-6 overflow-x-hidden p-6">
        <PageHeader crumb={streets.find((street) => street.id === streetId)?.name ?? 'Kazı planı'} title="Plan" street={street}>
          {isBroken ? <Badge tone="danger">Plan bozuldu</Badge> : <Badge tone="success">Plan geçerli</Badge>}
        </PageHeader>

        <section aria-label="Plan özeti" className="grid grid-cols-3 gap-4">
          <StatCard
            label="Çakışma"
            icon="construction"
            iconClass="text-accent"
            value={impact.conflicts.length}
            valueClass={impact.conflicts.length > 0 ? 'text-danger' : 'text-on-surface'}
          />
          <StatCard
            label="Gecikme"
            icon="error"
            iconClass="text-danger"
            value={`${extraDays} gün`}
            valueClass={extraDays > 0 ? 'text-danger' : 'text-on-surface'}
          />
          <StatCard label="Gecikme bildirimi" icon="schedule" value={`${impact.delay.days} gün`} />
        </section>

        <Card aria-label="Zaman çizelgesi" className="flex flex-1 flex-col gap-6 p-6">
          <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-headline-md">Koordineli Zaman Çizelgesi</h2>
              <p className="text-body-sm text-on-surface-variant tabular-nums">Gün 0 – {span} · Silik çubuklar ilk planı gösterir</p>
            </div>
            <div className="flex items-center gap-4 text-label-sm">
              <span className="flex items-center gap-1 text-on-surface-variant">
                <span className="inline-block h-2 w-3 rounded-sm border border-dashed border-outline bg-surface-variant" aria-hidden="true" />
                İlk plan
              </span>
              <span className="flex items-center gap-1 text-danger-text">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-danger" aria-hidden="true" />
                Çakışan iş
              </span>
            </div>
          </div>
          <Gantt
            plan={impact}
            ghost={initial}
            span={span}
            tone={(id) => (conflictIds.has(id) ? 'danger' : undefined)}
            marker={{ day: initial.finishDay, label: 'İlk plan bitişi' }}
            streetId={street.value}
          />
          <div className="flex items-center justify-between gap-4 border-t border-outline-variant pt-4">
            <span className="text-body-sm text-on-surface-variant">
              {jobName(impact.delay.jobId)} ilk planın başlangıcına göre {impact.delay.days} gün kaydı.
            </span>
            <span className="text-label-sm text-on-surface-variant tabular-nums">Gün 0 – {span}</span>
          </div>
          {impact.conflicts.length > 0 && (
            <section role="alert" aria-label="Plan çakışmaları" className="rounded bg-danger-tint p-4 text-danger-text">
              <h3 className="text-label-lg">Plan çakışmaları</h3>
              <ul className="list-disc pl-5">
                {impact.conflicts.map(({ jobId, withJobId }) => (
                  <li key={withJobId}>{jobName(jobId)} ile {jobName(withJobId)} çakışıyor.</li>
                ))}
              </ul>
            </section>
          )}
        </Card>
      </main>
    </div>
  );
}

// streetId: the street picked in the page header; '' lists the jobs of every street.
type PanelProps = { delay: Delay; streetId: string; replanned: Replanned; onChange: (d: Delay) => void; onReplan: () => void };

// Shown in the app's right rail, beside the content sheet.
export function DelayPanel({ replanned, ...props }: PanelProps) {
  const { delay, streetId: picked, onChange, onReplan } = props;
  const { jobs, agencies, streets } = usePlanData();
  const streetId = jobs.find((job) => job.id === delay.jobId)?.streetId;
  const street = streets.find(({ id }) => id === streetId);

  return (
        <section aria-label="Gecikme Bildir" className="flex flex-1 flex-col justify-between gap-6">
          <div className="flex flex-col gap-6">
            <header className="flex items-center justify-between gap-2 border-b border-black/10 pb-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-headline-md">Gecikme Bildir</h2>
                <p className="text-body-sm text-on-surface-variant">
                  {street ? `${street.name} · Etki önizlemesi` : 'Etki önizlemesi'}
                </p>
              </div>
              <IconButton icon="close" label="Kapat" onClick={() => go('plan')} />
            </header>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-label-sm text-on-surface-variant">İş</span>
                <select
                  value={delay.jobId}
                  onChange={(e) => onChange({ ...delay, jobId: e.target.value })}
                  className="w-full rounded border border-outline-variant bg-surface px-4 py-2.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)] text-body-md focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none"
                >
                  {/* Emergency repairs are never postponed: the API rejects their delay. */}
                  {jobs.filter((j) => !j.urgent && (!picked || j.streetId === picked)).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.type} ({agencyName(j, agencies)})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col gap-1">
                <span className="text-label-sm text-on-surface-variant">Gecikme</span>
                <div className="flex items-center justify-between rounded border border-outline-variant bg-surface p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)]">
                  <IconButton
                    icon="remove"
                    label="Gecikmeyi azalt"
                    disabled={delay.days <= 1}
                    onClick={() => onChange({ ...delay, days: delay.days - 1 })}
                  />
                  <output className="text-title-md tabular-nums" aria-label="Gecikme süresi" aria-live="polite">
                    {delay.days} gün
                  </output>
                  <IconButton
                    icon="add"
                    label="Gecikmeyi artır"
                    disabled={delay.days >= MAX_DELAY_DAYS}
                    onClick={() => onChange({ ...delay, days: delay.days + 1 })}
                  />
                </div>
              </div>

              <Breakpoints jobId={delay.jobId} />
            </div>

          </div>

          <div className="border-t border-black/10 pt-4">
            <Button className="w-full" onClick={onReplan} disabled={!replanned.result || replanned.pending}>
              Yeniden Planla
            </Button>
          </div>
        </section>
  );
}
