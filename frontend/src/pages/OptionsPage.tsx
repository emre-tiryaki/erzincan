import { useState } from 'react';
import { motion } from 'motion/react';
import { recommend, streetName, type Option, type OptionsData } from '../api.ts';
import { Notice, usePlanData } from '../plan-data.tsx';
import { tl } from '../format.ts';
import { finishDate, dayDate } from '../demo-date.ts';
import { go } from '../route.ts';
import { Gantt } from '../components/Gantt.tsx';
import { Badge, Button, Card, Icon, PageHeader } from '../components/ui.tsx';

type Props = { data?: OptionsData; error?: string; onReset: () => void; resetting: boolean; resetError?: string };

export function OptionsPage({ data, error, onReset, resetting, resetError }: Props) {
  const { jobs, streets } = usePlanData();
  const delay = data?.delay;
  const job = jobs.find((j) => j.id === delay?.jobId);

  return (
    <main className="flex min-h-screen flex-1 flex-col justify-between gap-6 overflow-x-hidden p-8">
      <div className="flex flex-col gap-6">
        <PageHeader crumb={delay ? `${job ? `${streetName(job, streets)} · ` : ''}${job?.type ?? delay.jobId} gecikmesi: ${delay.days} gün` : 'Gecikme yok'} title="Seçenekler">
          {delay && (
            <Button variant="secondary" onClick={onReset} disabled={resetting}>
              <Icon name="restart_alt" className="text-[18px]" />
              Sıfırla
            </Button>
          )}
        </PageHeader>
        {resetError && <p role="alert">{resetError}</p>}
        {!data ? <Notice error={error} /> : delay ? (
          data.streetIds.length > 0 ? (
            <>
              {data.streetIds.map((id) => {
                const name = streets.find((s) => s.id === id)?.name ?? id;
                return (
                  <section key={id} aria-label={name} className="flex flex-col gap-4">
                    <h2 className="text-title-md">{name}</h2>
                    <Compare options={data.options} streetId={id} />
                  </section>
                );
              })}
              {data.options.length === 1 && <Excluded data={data} />}
            </>
          ) : (
            <NoConflict />
          )
        ) : (
          <Empty />
        )}
      </div>
      <footer className="flex items-center justify-between border-t border-outline-variant pt-4 text-body-sm text-on-surface-variant">
        <p>Sistem yalnızca öneri verir; karar ve izin AYKOME&apos;dedir.</p>
        <p>Maliyetler sentetik birim tutarlarla tahmin edilir.</p>
      </footer>
    </main>
  );
}

function Empty() {
  return (
    <Card className="flex flex-col items-center gap-4 p-12 text-center">
      <Icon name="schedule" className="text-[32px] text-on-surface-variant" />
      <p className="text-body-md text-on-surface-variant">Seçenekleri görmek için önce bir gecikme bildirin.</p>
      <Button onClick={() => go('gecikme')}>Gecikme Bildir</Button>
    </Card>
  );
}

function NoConflict() {
  return (
    <Card className="flex flex-col items-center gap-4 p-12 text-center">
      <Icon name="check_circle" className="text-[32px] text-success" />
      <p className="text-body-md text-on-surface-variant">
        Gecikme hiçbir sokağın planında çakışma oluşturmuyor; yeniden planlama gerekmiyor.
      </p>
    </Card>
  );
}

// A single option is a valid result: say why the other candidates were left out.
function Excluded({ data }: { data: OptionsData }) {
  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 id="neden-tek" className="text-title-md">
        Neden tek seçenek?
      </h2>
      <ul aria-labelledby="neden-tek" className="flex flex-col gap-2 text-body-md text-on-surface-variant">
        {data.excluded.map((e) => (
          <li key={e.id}>
            <span className="text-on-surface">{e.id}: </span>
            {e.reason}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Compare({ options, streetId }: { options: Option[]; streetId: string }) {
  const best = recommend(options);
  const [picked, setPicked] = useState<Option['id']>();
  const { plan: initial } = usePlanData();
  const span = Math.max(initial.finishDay, ...options.map((o) => o.finishDay));

  return (
    <section
      aria-label="Plan seçenekleri karşılaştırması"
      className={`grid gap-6 ${options.length >= 3 ? 'grid-cols-3' : options.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
    >
      {options.map((o, i) => (
        <motion.div
          key={o.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', bounce: 0, duration: 0.45, delay: i * 0.06 }}
        >
          <OptionCard
            option={o}
            recommended={o.id === best}
            picked={o.id === picked}
            onPick={() => setPicked(o.id)}
            span={span}
            streetId={streetId}
          />
        </motion.div>
      ))}
    </section>
  );
}

function OptionCard({
  option: o,
  recommended,
  picked,
  onPick,
  span,
  streetId,
}: {
  option: Option;
  recommended: boolean;
  picked: boolean;
  onPick: () => void;
  span: number;
  streetId: string;
}) {
  const { startDate } = usePlanData();
  const metrics = [
    { label: 'Bitiş', value: finishDate(startDate, o.finishDay), cls: 'text-on-surface' },
    { label: 'Gecikme', value: `${o.delayDays} gün`, cls: o.delayDays > 0 ? 'text-warning-text' : 'text-success-text' },
    { label: 'Kazı', value: o.excavationCount, cls: o.excavationCount > 1 ? 'text-warning-text' : 'text-success-text' },
    { label: 'Maliyet', value: tl(o.cost), cls: 'text-on-surface' },
  ];

  return (
    <article
      aria-label={`Seçenek ${o.id}`}
      className={`flex h-full flex-col justify-between gap-6 rounded-lg bg-surface p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover ${
        recommended ? 'border-2 border-accent' : 'border border-outline-variant'
      } ${picked ? 'ring-4 ring-primary' : ''}`}
    >
      <div className="flex flex-col gap-6">
        <header className="flex items-start justify-between gap-2 border-b border-outline-variant pb-4">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-label-lg ${
                recommended ? 'bg-primary text-white' : 'border border-outline-variant bg-surface-variant'
              }`}
            >
              {o.id}
            </span>
            <h2 className="text-headline-md">{o.title}</h2>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {recommended && <Badge tone="accent">Önerilen</Badge>}
            {picked && <Badge tone="success">Seçilen</Badge>}
          </div>
        </header>
        {/* Seçim yalnızca ekranda tutulur; karar ve izin AYKOME'dedir. */}
        <Button variant={picked ? 'primary' : 'secondary'} aria-pressed={picked} onClick={onPick}>
          Bu seçeneği seç
        </Button>

        <div className="flex flex-col gap-2 rounded border border-outline-variant bg-bg p-4 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]">
          <span className="text-label-sm text-on-surface-variant">Mini Zaman Çizelgesi</span>
          <Gantt plan={o.plan} span={span} compact streetId={streetId} />
        </div>

        <dl className="grid grid-cols-2 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="flex flex-col gap-1 rounded bg-bg p-4">
              <dt className="text-body-sm text-on-surface-variant">{m.label}</dt>
              <dd className={`text-title-md tabular-nums ${m.cls}`}>{m.value}</dd>
            </div>
          ))}
        </dl>

        <p className="text-body-sm text-on-surface">
          <span className="text-label-lg">Gerekçe: </span>
          {o.rationale}
        </p>
        {o.decideBy !== undefined && (
          <p className="text-body-sm text-warning-text">Son karar günü: {dayDate(startDate, o.decideBy)}</p>
        )}
        {o.savings !== undefined && (
          <p className="text-body-sm text-success-text">Ayrı yapılsaydı +{tl(o.savings)} daha pahalı olurdu.</p>
        )}
        {o.winterBan && <Badge tone="warning">Kış kazı yasağından etkileniyor</Badge>}
      </div>

      {o.violations.length > 0 ? (
        <div role="alert" className="flex items-start gap-2 rounded border border-outline-variant bg-warning-tint px-4 py-2">
          <Icon name="warning" className="shrink-0 text-[18px] text-warning" />
          <div className="flex min-w-0 flex-col gap-1 text-warning-text">
            <span className="text-label-lg">Teknik uygunluk doğrulanmadı</span>
            <ul className="list-disc pl-4 text-body-sm">
              {o.violations.map((violation, index) => (
                <li key={index}>{violation.message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2 border-t border-outline-variant pt-4">
          <div className="flex min-w-0 flex-col gap-1 text-body-sm">
            <span className={recommended ? 'text-accent-text' : 'text-on-surface-variant'}>Kurallara uygun</span>
            <p className="text-on-surface-variant">
              Acil arıza ertelenmez · Derin hat önce · Nihai asfalt en son · Bağlı iş, öncekinden sonra
            </p>
          </div>
          <Icon name="check_circle" fill className={`shrink-0 text-[20px] ${recommended ? 'text-accent' : 'text-success'}`} />
        </div>
      )}
    </article>
  );
}
