import { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { defaultDelay, type Delay } from './api.ts';
import { go, useRoute } from './route.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { MapPage } from './pages/MapPage.tsx';
import { PlanPage } from './pages/PlanPage.tsx';
import { DelayPage } from './pages/DelayPage.tsx';
import { OptionsPage } from './pages/OptionsPage.tsx';

export function App() {
  const route = useRoute();
  const [delay, setDelay] = useState<Delay>(defaultDelay);
  const [reported, setReported] = useState(false);

  const page = {
    harita: <MapPage />,
    plan: <PlanPage />,
    gecikme: (
      <DelayPage
        delay={delay}
        onChange={setDelay}
        onReplan={() => {
          setReported(true);
          go('secenekler');
        }}
      />
    ),
    secenekler: (
      <OptionsPage
        delay={delay}
        reported={reported}
        onReset={() => {
          setDelay(defaultDelay);
          setReported(false);
          go('plan');
        }}
      />
    ),
  }[route];

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen w-full">
        <Sidebar route={route} />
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
    </MotionConfig>
  );
}
