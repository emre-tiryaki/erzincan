import { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { resetDelay, type Delay } from './api.ts';
import { Notice, PlanDataLoader, useOptions, usePlanData, useReplan, useStreetPick } from './plan-data.tsx';
import { go, useRoute } from './route.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { MapPage, MapPanel } from './pages/MapPage.tsx';
import { PlanPage } from './pages/PlanPage.tsx';
import { DelayPage, DelayPanel } from './pages/DelayPage.tsx';
import { OptionsPage } from './pages/OptionsPage.tsx';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <PlanDataLoader>{(activeDelay) => <DemoWorkspace activeDelay={activeDelay} />}</PlanDataLoader>
    </MotionConfig>
  );
}

function DemoWorkspace({ activeDelay }: { activeDelay: Delay | null }) {
  const { suggestedDelay, jobs } = usePlanData();
  const delayable = jobs.find((j) => !j.urgent);
  const defaultDelay = suggestedDelay ?? (delayable ? { jobId: delayable.id, days: 1 } : null);
  const route = useRoute();
  const [delay, setDelay] = useState<Delay | null>(activeDelay);
  const current = delay ?? defaultDelay;
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string>();
  const [roadId, setRoadId] = useState<string | null>(null);
  const replanned = useReplan(route === 'gecikme' ? current : null);
  const options = useOptions(route === 'secenekler');
  const streetPick = useStreetPick();
  // The delay panel lists only the picked street's jobs: move the delay onto that street when it is elsewhere.
  const street = {
    ...streetPick,
    onChange: (streetId: string) => {
      streetPick.onChange(streetId);
      const onStreet = jobs.filter((j) => !j.urgent && j.streetId === streetId);
      if (streetId && current && !onStreet.some((j) => j.id === current.jobId) && onStreet[0])
        setDelay({ jobId: onStreet[0].id, days: current.days });
    },
  };

  const page = {
    harita: <MapPage roadId={roadId} onSelect={setRoadId} />,
    plan: <PlanPage />,
    gecikme: current ? <DelayPage replanned={replanned} street={street} /> : <Notice error="İlk planda geciktirilebilecek iş yok." />,
    secenekler: (
      <OptionsPage
        data={options.data}
        error={options.error}
        resetting={resetting}
        resetError={resetError}
        onReset={async () => {
          setResetting(true);
          setResetError(undefined);
          try {
            await resetDelay();
            setDelay(null);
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
    harita: <MapPanel roadId={roadId} />,
    gecikme: current ? (
      <DelayPanel
        delay={current}
        streetId={street.value}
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
          <nav aria-label="Demo adımları" className="flex flex-wrap gap-4 border-b border-outline-variant px-8 py-3 text-label-lg">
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
