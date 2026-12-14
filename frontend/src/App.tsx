import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  assignJob, createJob, fetchJobs, fetchRoads, fetchStreetPlans, publishPlan, resetDelay,
  type Delay, type Job, type Road, type StreetPlanSummary,
} from './api.ts';
import { Notice, PlanDataLoader, useOptions, usePlanData, useReplan } from './plan-data.tsx';
import { go, useRoute } from './route.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { MapPage, MapPanel } from './pages/MapPage.tsx';
import { PlanPage } from './pages/PlanPage.tsx';
import { DelayPage, DelayPanel } from './pages/DelayPage.tsx';
import { OptionsPage } from './pages/OptionsPage.tsx';

export function App() {
  const [streetId, setStreetId] = useState<string>();
  const [roadId, setRoadId] = useState<string | null>(null);
  const [roads, setRoads] = useState<Road[]>([]);
  const [catalog, setCatalog] = useState<{ jobs: Job[]; plans: StreetPlanSummary[] }>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let stale = false;
    fetchRoads().then((data) => !stale && setRoads(data), () => !stale && setError('Sokaklar yüklenemedi.'));
    return () => { stale = true; };
  }, []);
  useEffect(() => {
    let stale = false;
    Promise.all([fetchJobs(), fetchStreetPlans()]).then(
      ([jobs, plans]) => !stale && setCatalog({ jobs, plans }),
      () => !stale && setError('İşler yüklenemedi.'),
    );
    return () => { stale = true; };
  }, [revision]);

  return (
    <MotionConfig reducedMotion="user">
      {error || !catalog || roads.length === 0 ? <Notice error={error} /> : (
        <PlanDataLoader key={streetId ?? 'default'} streetId={streetId} revision={revision}>
          {(activeDelay) => (
            <Workspace
              activeDelay={activeDelay} roads={roads} plans={catalog.plans} allJobs={catalog.jobs}
              roadId={roadId} setRoadId={setRoadId} setStreetId={setStreetId} reload={() => setRevision((n) => n + 1)}
            />
          )}
        </PlanDataLoader>
      )}
    </MotionConfig>
  );
}

function Workspace({ activeDelay, roads, plans, allJobs, roadId, setRoadId, setStreetId, reload }: {
  activeDelay: Delay | null;
  roads: Road[];
  plans: StreetPlanSummary[];
  allJobs: Job[];
  roadId: string | null;
  setRoadId: (id: string) => void;
  setStreetId: (id: string) => void;
  reload: () => void;
}) {
  const { suggestedDelay, jobs, streets } = usePlanData();
  const streetId = streets[0]?.id;
  const defaultDelay = suggestedDelay ?? (jobs[0] ? { jobId: jobs[0].id, days: 1 } : null);
  const route = useRoute();
  const [delay, setDelay] = useState<Delay | null>(activeDelay ?? defaultDelay);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string>();
  const selectedDelay = delay && jobs.some((job) => job.id === delay.jobId) ? delay : defaultDelay;
  const replanned = useReplan(route === 'gecikme' ? selectedDelay : null);
  const options = useOptions(route === 'secenekler', streetId, selectedDelay?.jobId);

  const page = {
    harita: <MapPage roadId={roadId} onSelect={setRoadId} roads={roads} plans={plans} jobs={allJobs} />,
    plan: <PlanPage streetsWithWork={plans} onSelectStreet={setStreetId} />,
    gecikme: selectedDelay ? <DelayPage replanned={replanned} /> : <Notice error="Bu sokakta geciktirilebilecek iş yok." />,
    secenekler: (
      <OptionsPage
        data={options.data}
        error={options.error}
        resetting={resetting}
        resetError={resetError}
        onPublish={async (optionId) => {
          if (!streetId || !options.data?.delay) return;
          await publishPlan(streetId, options.data.delay, optionId);
          reload();
          go('plan');
        }}
        onReset={async () => {
          setResetting(true);
          setResetError(undefined);
          try {
            await resetDelay(streetId, options.data?.delay?.jobId);
            setDelay(defaultDelay);
            reload();
            go('plan');
          } catch {
            setResetError('Demo sıfırlanamadı. Tekrar deneyin.');
          } finally {
            setResetting(false);
          }
        }}
      />
    ),
  }[route];

  // Right rail: same flat material as the left sidebar, beside the sheet instead of a card inside it.
  const panel = {
    harita: (
      <MapPanel
        roadId={roadId}
        onRoadChange={setRoadId}
        roads={roads}
        jobs={allJobs}
        onAssign={async (id, jobId, startDay) => {
          await assignJob(id, jobId, startDay);
          reload();
        }}
        onCreate={async (input) => {
          await createJob(input);
          reload();
        }}
        onViewPlan={() => {
          if (roadId) setStreetId(roadId);
          go('plan');
        }}
      />
    ),
    gecikme: selectedDelay ? (
      <DelayPanel
        delay={selectedDelay}
        replanned={replanned}
        onChange={setDelay}
        onReplan={() => go('secenekler')}
      />
    ) : null,
  }[route as string];

  return (
      <div className="flex h-screen w-full overflow-hidden bg-bg">
        <Sidebar route={route} />
        {/* Content sits on a white sheet with rounded corners; the sidebar color shows around them. */}
        <div
          className={`relative z-10 flex min-w-0 flex-1 flex-col overflow-y-auto rounded-l-3xl border-l border-outline-variant bg-white ${
            panel ? 'rounded-r-3xl border-r shadow-[0_0_24px_rgba(0,0,0,0.06)]' : 'shadow-[-6px_0_24px_rgba(0,0,0,0.06)]'
          }`}
        >
        {route !== 'harita' && (
          <nav aria-label="Plan adımları" className="flex flex-wrap gap-4 border-b border-outline-variant px-8 py-3 text-label-lg">
            <label>
              Çalışma atanan sokaklar
              <select className="ml-2" value={streetId ?? ''} onChange={(event) => setStreetId(event.target.value)}>
                {!plans.some((item) => item.id === streetId) && <option value={streetId ?? ''}>{streets[0]?.name ?? 'Sokak seçin'}</option>}
                {plans.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.jobCount} iş){item.published ? ' · Geçerli plan var' : ''}</option>)}
              </select>
            </label>
            {([
              ['plan', 'İlk plan'],
              ['gecikme', 'Gecikme ve çakışmalar'],
              ['secenekler', 'Seçenekler'],
            ] as const).map(([step, label]) => (
              <a key={step} href={`#${step}`} aria-current={route === step ? 'step' : undefined}
                className={route === step ? 'text-accent underline' : 'text-on-surface-variant'}>
                {label}
              </a>
            ))}
          </nav>
        )}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route}
            className="flex min-w-0 flex-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            {page}
          </motion.div>
        </AnimatePresence>
        </div>
        {/* The rail widens out of the right edge and closes back into it; its content swaps with the route. */}
        <AnimatePresence initial={false}>
          {panel && (
            <motion.aside
              key="rail"
              className="flex h-full shrink-0 justify-end overflow-hidden"
              initial={{ width: 0 }}
              animate={{ width: 360 }}
              exit={{ width: 0 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            >
              <motion.div
                key={route}
                className="flex w-[360px] shrink-0 overflow-y-auto p-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              >
                {panel}
              </motion.div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
  );
}
