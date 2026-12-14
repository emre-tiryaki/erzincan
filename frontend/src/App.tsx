import { useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { defaultDelay, type Delay } from "./api.ts";
import { go, useRoute } from "./route.ts";
import { Sidebar } from "./components/Sidebar.tsx";
import { MapPage } from "./pages/MapPage.tsx";
import { PlanPage } from "./pages/PlanPage.tsx";
import { DelayPage, DelayPanel } from "./pages/DelayPage.tsx";
import { OptionsPage } from "./pages/OptionsPage.tsx";

export function App() {
  const route = useRoute();
  const [delay, setDelay] = useState<Delay>(defaultDelay);
  const [reported, setReported] = useState(false);

  const page = {
    harita: <MapPage />,
    plan: <PlanPage />,
    gecikme: <DelayPage delay={delay} />,
    secenekler: (
      <OptionsPage
        delay={delay}
        reported={reported}
        onReset={() => {
          setDelay(defaultDelay);
          setReported(false);
          go("plan");
        }}
      />
    ),
  }[route];
  const panel = route === "gecikme";

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-full overflow-hidden bg-bg">
        <Sidebar route={route} />
        {/* Content sits on a white sheet with rounded corners; the sidebar color shows around them. */}
        <div
          className={`relative z-10 flex min-w-0 flex-1 overflow-y-auto rounded-l-3xl border-l border-outline-variant bg-white transition-[border-radius] duration-300 ${
            panel
              ? "rounded-r-3xl border-r shadow-[0_0_24px_rgba(0,0,0,0.06)]"
              : "shadow-[-6px_0_24px_rgba(0,0,0,0.06)]"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={route}
              className="flex min-w-0 flex-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              {page}
            </motion.div>
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {panel && (
            <DelayPanel
              key="delay-panel"
              delay={delay}
              onChange={setDelay}
              onReplan={() => {
                setReported(true);
                go("secenekler");
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
