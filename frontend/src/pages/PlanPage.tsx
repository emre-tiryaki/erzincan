import { streetName } from '../api.ts';
import { tl } from '../format.ts';
import { finishDate } from '../demo-date.ts';
import { go } from '../route.ts';
import { futureBar, Gantt } from '../components/Gantt.tsx';
import { usePlanData, useStreetPick } from '../plan-data.tsx';
import { Badge, Button, Card, Icon, PageHeader, StatCard } from '../components/ui.tsx';
import { useState } from 'react';
import { EXCAVATION_COST, REASPHALT_COST } from '../../../planner/src/cost-parameters.ts';

export function PlanPage() {
  const { plan, jobs, startDate, streets, futureJobs } = usePlanData();
  const names = [...new Set([...jobs, ...futureJobs].map((j) => streetName(j, streets)))];
  const crumb =
    names.length === 1 ? names[0] : `${names.length} sokak: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ', …' : ''}`;
  const span = Math.max(plan.finishDay, ...futureJobs.map((j) => j.plannedDay! + j.durationDays));
  const street = useStreetPick();
  const [costOpen, setCostOpen] = useState(false);
  if (plan.jobs.length === 0) {
    return (
      <main className="flex min-h-screen flex-1 flex-col gap-6 p-8">
        <PageHeader crumb="Kazı planı" title="Plan" />
        <p className="text-body-md text-on-surface-variant">
          {futureJobs.length ? 'İlk planda iş yok.' : 'Veritabanında kayıtlı iş yok.'}
        </p>
        {futureJobs.length > 0 && (
          <Card aria-label="Zaman çizelgesi" className="flex flex-col gap-6 p-6">
            <Legend future />
            <Gantt plan={plan} span={span} showFuture />
          </Card>
        )}
      </main>
    );
  }
  return (
    <main className="flex min-h-screen flex-1 flex-col gap-6 overflow-x-hidden p-8">
      <PageHeader crumb={crumb} title="Plan" street={street}>
        <Button variant="secondary" onClick={() => go('gecikme')}>
          <Icon name="report_problem" className="text-[18px] text-warning" />
          Gecikme Bildir
        </Button>
      </PageHeader>

      <section aria-label="Plan özeti" className="grid grid-cols-3 gap-4">
        <StatCard
          label="Kazı sayısı"
          icon="construction"
          iconClass="text-accent"
          value={plan.excavationCount}
          aside={plan.excavationCount === 1 && <Badge tone="success">Tek pencere</Badge>}
        />
        <StatCard
          label="Bitiş"
          icon="check_circle"
          iconClass="text-success"
          value={`${plan.finishDay}. gün`}
          aside={<span className="text-body-sm text-on-surface-variant">{finishDate(startDate, plan.finishDay)}</span>}
        />
        <StatCard
          label="Tahmini maliyet"
          icon="payments"
          value={
            <button type="button" aria-expanded={costOpen} onClick={() => setCostOpen(!costOpen)} className="cursor-pointer underline decoration-dotted">
              {tl(plan.cost)}
            </button>
          }
          aside={<span className="text-body-sm text-on-surface-variant">Koordineli</span>}
        />
      </section>
      {costOpen && <CostBreakdown />}

      <Card aria-label="Zaman çizelgesi" className="flex flex-1 flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-headline-md">Koordineli Zaman Çizelgesi</h2>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Gün 0 – {plan.finishDay} · {plan.jobs.length} iş, her sokakta bir ekip
            </p>
          </div>
          <Legend future={futureJobs.length > 0} />
        </div>
        <Gantt plan={plan} span={span} showFuture streetId={street.value} />
        <div className="flex items-center gap-2 border-t border-outline-variant pt-4">
          <Icon name="info" className="text-[18px] text-accent" />
          <span className="text-body-sm text-on-surface-variant">
            Acil arıza önce, derin hatlar sığ hatlardan önce yapılır; nihai asfalt {plan.finishDay}. gün sonunda en son atılır.
          </span>
        </div>
      </Card>
    </main>
  );
}

export function Legend({ future = false }: { future?: boolean }) {
  const items = [
    ['bg-danger', 'Acil'],
    ['bg-primary', 'Derin hat'],
    ['bg-warning', 'Sığ hat'],
    ['bg-success', 'Asfalt'],
  ];
  return (
    <div className="flex items-center gap-4">
      {items.map(([c, l]) => (
        <span key={l} className="flex items-center gap-1 text-label-sm text-on-surface-variant">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${c}`} aria-hidden="true" />
          {l}
        </span>
      ))}
      {future && (
        <span className="flex items-center gap-1 text-label-sm text-on-surface-variant">
          <span className={`inline-block h-2.5 w-4 rounded-sm bg-on-surface-variant ${futureBar}`} aria-hidden="true" />
          İleri tarihli (ayrı kazı)
        </span>
      )}
    </div>
  );
}

// What the estimated cost is made of: each job's own cost, the digs and the re-asphalting after a reopening.
function CostBreakdown() {
  const { plan, jobs } = usePlanData();
  const planned = plan.jobs.map((s) => jobs.find((j) => j.id === s.jobId)!);
  const reopenings = plan.excavationCount - new Set(planned.map((j) => j.streetId)).size;
  const rows: [string, number][] = [
    ...planned.map((j): [string, number] => [j.type, j.cost]),
    [`Kazı ve geçici kapatma (${plan.excavationCount} × ${tl(EXCAVATION_COST)})`, plan.excavationCount * EXCAVATION_COST],
    ...(reopenings > 0 ? [[`Yeniden asfaltlama (${reopenings} × ${tl(REASPHALT_COST)})`, reopenings * REASPHALT_COST] as [string, number]] : []),
    ['Toplam', plan.cost],
  ];
  return (
    <Card className="p-6">
      <ul aria-label="Maliyet dökümü" className="flex flex-col gap-2 text-body-md">
        {rows.map(([label, cost], i) => (
          <li key={i} className={`flex justify-between gap-4 ${i === rows.length - 1 ? 'border-t border-outline-variant pt-2 text-label-lg' : ''}`}>
            <span>{label}</span>
            <span className="tabular-nums">{tl(cost)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
