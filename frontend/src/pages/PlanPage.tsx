import { tl } from '../format.ts';
import { dayDate, finishDate } from '../demo-date.ts';
import type { StreetPlanSummary } from '../api.ts';
import { go } from '../route.ts';
import { Gantt } from '../components/Gantt.tsx';
import { usePlanData } from '../plan-data.tsx';
import { Badge, Button, Card, Icon, PageHeader, StatCard } from '../components/ui.tsx';

function FutureJobs() {
  const { futureJobs, streets, startDate } = usePlanData();
  if (futureJobs.length === 0) return null;
  return (
    <Card aria-label="İleri tarihli" className="flex flex-col gap-3 p-6">
      <h2 className="text-title-md">İleri tarihli işler</h2>
      <ul aria-label="İleri tarihli işler" className="flex flex-col gap-2">
        {futureJobs.map((j) => (
          <li key={j.id} className="flex items-center justify-between gap-4 text-body-md">
            <span>
              {j.type} · {streets.find((s) => s.id === j.streetId)?.name ?? j.streetId}
            </span>
            <span className="text-on-surface-variant tabular-nums">
              {dayDate(startDate, j.plannedDay!)} – {dayDate(startDate, j.plannedDay! + j.durationDays - 1)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function PlanPage({ streetsWithWork, onSelectStreet }: {
  streetsWithWork: StreetPlanSummary[]; onSelectStreet: (id: string) => void;
}) {
  const { plan: initial, publishedPlan, startDate, streets } = usePlanData();
  const plan = publishedPlan ?? initial;
  return (
    <main className="flex min-h-screen flex-1 flex-col gap-6 overflow-x-hidden p-8">
      <PageHeader crumb={streets.length === 1 ? streets[0].name : 'Kazı planı'} title="Plan">
        {publishedPlan && <Badge tone="success">Geçerli plan</Badge>}
        <Button variant="secondary" onClick={() => go('gecikme')}>
          <Icon name="report_problem" className="text-[18px] text-warning" />
          Gecikme Bildir
        </Button>
      </PageHeader>

      <details open className="rounded border border-outline-variant p-4">
        <summary className="text-label-lg">Sokak planları ({streetsWithWork.length})</summary>
        <ul className="mt-3 grid max-h-48 gap-2 overflow-y-auto sm:grid-cols-2">
          {streetsWithWork.map((street) => (
            <li key={street.id}>
              <button type="button" aria-current={streets[0]?.id === street.id ? 'true' : undefined}
                className="flex w-full justify-between rounded border border-outline-variant px-3 py-2 text-left aria-current:border-accent"
                onClick={() => onSelectStreet(street.id)}>
                <span>{street.name}</span><span>{street.jobCount} iş{street.published ? ' · Geçerli plan' : ''}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>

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
          value={tl(plan.cost)}
          aside={<span className="text-body-sm text-on-surface-variant">Koordineli</span>}
        />
      </section>

      <Card aria-label="Zaman çizelgesi" className="flex flex-1 flex-col gap-6 p-6">
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-headline-md">Koordineli Zaman Çizelgesi</h2>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Gün 0 – {plan.finishDay} · {plan.jobs.length} iş, tek ekip, ardışık
            </p>
          </div>
          <Legend />
        </div>
        {plan.jobs.length ? <Gantt plan={plan} span={plan.finishDay} /> : <p>Bu sokakta atanmış iş yok.</p>}
        <div className="flex items-center gap-2 border-t border-outline-variant pt-4">
          <Icon name="info" className="text-[18px] text-accent" />
          <span className="text-body-sm text-on-surface-variant">
            Acil arıza önce, derin hatlar sığ hatlardan önce yapılır; nihai asfalt {plan.finishDay}. gün sonunda en son atılır.
          </span>
        </div>
      </Card>
      <FutureJobs />
    </main>
  );
}

export function Legend() {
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
    </div>
  );
}
