import { motion } from "motion/react";
import { getBrokenPlan, getPlan, jobs, type Delay } from "../api.ts";
import { tl } from "../format.ts";
import { go } from "../route.ts";
import { Gantt } from "../components/Gantt.tsx";
import {
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  PageHeader,
  StatCard,
} from "../components/ui.tsx";

export const MAX_DELAY = 14;

function useImpact(delay: Delay) {
  const initial = getPlan();
  const broken = getBrokenPlan(delay);
  const job = jobs.find((j) => j.id === delay.jobId)!;
  const extraDays = broken.finishDay - initial.finishDay;
  const shifted = broken.jobs.filter(
    (s) =>
      s.startDay !== initial.jobs.find((i) => i.jobId === s.jobId)?.startDay,
  );
  const lateIds = new Set(
    broken.jobs.filter((s) => s.endDay > initial.finishDay).map((s) => s.jobId),
  );
  const isBroken =
    extraDays > 0 || broken.excavationCount > initial.excavationCount;
  const span = Math.max(broken.finishDay, initial.finishDay);
  return { initial, broken, job, extraDays, shifted, lateIds, isBroken, span };
}

export function DelayPage({ delay }: { delay: Delay }) {
  const { initial, broken, extraDays, lateIds, isBroken, span } =
    useImpact(delay);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 overflow-x-hidden p-6">
      <PageHeader crumb="Merkez Bölge" title="Plan">
        {isBroken ? (
          <Badge tone="danger">Plan bozuldu</Badge>
        ) : (
          <Badge tone="success">Plan geçerli</Badge>
        )}
      </PageHeader>

      <section aria-label="Plan özeti" className="grid grid-cols-3 gap-4">
        <StatCard
          label="Kazı sayısı"
          icon="construction"
          iconClass="text-accent"
          value={broken.excavationCount}
          valueClass={
            broken.excavationCount > initial.excavationCount
              ? "text-danger"
              : "text-on-surface"
          }
        />
        <StatCard
          label="Gecikme"
          icon="error"
          iconClass="text-danger"
          value={`${extraDays} gün`}
          valueClass={extraDays > 0 ? "text-danger" : "text-on-surface"}
        />
        <StatCard
          label="Tahmini maliyet"
          icon="payments"
          value={tl(broken.cost)}
        />
      </section>

      <Card
        aria-label="Zaman çizelgesi"
        className="flex flex-1 flex-col gap-6 p-6"
      >
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant pb-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-headline-md">Koordineli Zaman Çizelgesi</h2>
            <p className="text-body-sm text-on-surface-variant tabular-nums">
              Gün 0 – {span} · Silik çubuklar ilk planı gösterir
            </p>
          </div>
          <div className="flex items-center gap-4 text-label-sm">
            <span className="flex items-center gap-1 text-on-surface-variant">
              <span
                className="inline-block h-2 w-3 rounded-sm border border-dashed border-outline bg-surface-variant"
                aria-hidden="true"
              />
              İlk plan
            </span>
            <span className="flex items-center gap-1 text-danger-text">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full bg-danger"
                aria-hidden="true"
              />
              İlk bitişi aşan iş
            </span>
          </div>
        </div>
        <Gantt
          plan={broken}
          ghost={initial}
          span={span}
          tone={(id) => (lateIds.has(id) ? "danger" : undefined)}
          marker={{ day: initial.finishDay, label: "İlk plan bitişi" }}
        />
        <div className="flex items-center justify-between gap-4 border-t border-outline-variant pt-4">
          <span className="text-body-sm text-on-surface-variant">
            {delay.days} günlük gecikme bitişi {broken.finishDay}. güne itiyor.
          </span>
          <span className="text-label-sm text-on-surface-variant tabular-nums">
            Gün 0 – {span}
          </span>
        </div>
      </Card>
    </main>
  );
}

type PanelProps = {
  delay: Delay;
  onChange: (d: Delay) => void;
  onReplan: () => void;
};

// Sits beside the content sheet like the left sidebar; widens out from the right edge and closes back into it.
export function DelayPanel({ delay, onChange, onReplan }: PanelProps) {
  const { broken, job, extraDays, shifted, isBroken } = useImpact(delay);

  return (
    <motion.aside
      aria-label="Gecikme Bildir"
      className="flex h-full shrink-0 justify-end overflow-hidden"
      initial={{ width: 0 }}
      animate={{ width: 360 }}
      exit={{ width: 0 }}
      transition={{ type: "spring", bounce: 0, duration: 0.35 }}
    >
      <div className="flex w-[360px] shrink-0 flex-col justify-between gap-6 overflow-y-auto p-6">
        <div className="flex flex-col gap-6">
          <header className="flex items-center justify-between gap-2 border-b border-black/10 pb-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-headline-md">Gecikme Bildir</h2>
              <p className="text-body-sm text-on-surface-variant">
                Örnek Sokak · Etki önizlemesi
              </p>
            </div>
            <IconButton icon="close" label="Kapat" onClick={() => go("plan")} />
          </header>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-label-sm text-on-surface-variant">İş</span>
              <select
                value={delay.jobId}
                onChange={(e) => onChange({ ...delay, jobId: e.target.value })}
                className="w-full rounded border border-outline-variant bg-surface px-4 py-2.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)] text-body-md focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.type} ({j.agency})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1">
              <span className="text-label-sm text-on-surface-variant">
                Gecikme
              </span>
              <div className="flex items-center justify-between rounded border border-outline-variant bg-surface p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.05)]">
                <IconButton
                  icon="remove"
                  label="Gecikmeyi azalt"
                  disabled={delay.days <= 1}
                  onClick={() => onChange({ ...delay, days: delay.days - 1 })}
                />
                <output
                  className="text-title-md tabular-nums"
                  aria-label="Gecikme süresi"
                  aria-live="polite"
                >
                  {delay.days} gün
                </output>
                <IconButton
                  icon="add"
                  label="Gecikmeyi artır"
                  disabled={delay.days >= MAX_DELAY}
                  onClick={() => onChange({ ...delay, days: delay.days + 1 })}
                />
              </div>
            </div>
          </div>

          {isBroken ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-outline-variant bg-danger-tint p-4"
            >
              <Icon
                name="warning"
                className="mt-0.5 shrink-0 text-[20px] text-danger"
              />
              <div className="flex flex-col gap-1 text-danger-text">
                <p className="text-label-lg">
                  Plan{" "}
                  {extraDays > 0
                    ? `${extraDays} gün uzuyor`
                    : "ek kazı gerektiriyor"}
                </p>
                <p className="text-body-sm">
                  {job.type} beklenirse {shifted.length} iş kayıyor, sokak{" "}
                  {broken.excavationCount} kez kazılıyor. Seçenekler yeniden
                  hesaplanmalı.
                </p>
              </div>
            </div>
          ) : (
            <div
              role="status"
              className="flex items-start gap-2 rounded border border-outline-variant bg-success-tint p-4 text-success-text"
            >
              <Icon
                name="check_circle"
                className="mt-0.5 shrink-0 text-[20px] text-success"
              />
              <p className="text-label-lg">Bu gecikme planı bozmuyor.</p>
            </div>
          )}
        </div>

        <div className="border-t border-black/10 pt-4">
          <Button className="w-full" onClick={onReplan}>
            Yeniden Planla
          </Button>
        </div>
      </div>
    </motion.aside>
  );
}
