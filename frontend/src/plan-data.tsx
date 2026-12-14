import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  ApiError, fetchOptions, fetchPlan, replan, type Delay, type OptionsData, type ReplanResult, type PlanData,
} from './api.ts';
import { Icon } from './components/ui.tsx';

const PlanDataContext = createContext<PlanData | null>(null);
export const PlanDataProvider = PlanDataContext.Provider;

// Replaces the loaded plan data, e.g. with the response after saving a job.
const SetPlanDataContext = createContext<(plan: PlanData) => void>(() => {});
export const useSetPlanData = () => useContext(SetPlanDataContext);

// Jobs and the initial plan from GET /plan, loaded once by PlanDataLoader.
export function usePlanData(): PlanData {
  const data = useContext(PlanDataContext);
  if (!data) throw new Error('usePlanData needs PlanDataLoader');
  return data;
}

// The street picked in the page header; '' shows every street.
export function useStreetPick() {
  const { jobs, futureJobs, streets } = usePlanData();
  const [value, onChange] = useState('');
  const ids = new Set([...jobs, ...futureJobs].map((j) => j.streetId));
  return { value, onChange, options: streets.filter((s) => ids.has(s.id)) };
}

export function Notice({ error }: { error?: string }) {
  return (
    <div role={error ? 'alert' : 'status'} className="flex flex-1 items-center justify-center gap-2 p-8 text-body-md text-on-surface-variant">
      <Icon name={error ? 'cloud_off' : 'hourglass_empty'} className="text-[20px]" />
      {error ?? 'Yükleniyor…'}
    </div>
  );
}

const offline = 'Sunucuya ulaşılamadı. Backend çalışıyor mu?';

export function PlanDataLoader({ children }: { children: (activeDelay: Delay | null) => ReactNode }) {
  const [data, setData] = useState<{ plan: PlanData; delay: Delay | null }>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    Promise.all([fetchPlan(), fetchOptions()]).then(
      ([plan, { delay }]) => setData({ plan, delay }),
      () => setError(offline),
    );
  }, []);
  if (!data) return <Notice error={error} />;
  return (
    <SetPlanDataContext.Provider value={(plan) => setData((d) => d && { ...d, plan })}>
      <PlanDataProvider value={data.plan}>{children(data.delay)}</PlanDataProvider>
    </SetPlanDataContext.Provider>
  );
}

export type Replanned = { result?: ReplanResult; error?: string; pending: boolean };

export function useOptions(active: boolean) {
  const [state, setState] = useState<{ data?: OptionsData; error?: string }>({});
  useEffect(() => {
    setState({});
    if (!active) return;
    let stale = false;
    fetchOptions().then(
      (data) => !stale && setState({ data }),
      () => !stale && setState({ error: offline }),
    );
    return () => {
      stale = true;
    };
  }, [active]);
  return state;
}

// Sends the delay to the server and loads its options. A null delay sends nothing.
export function useReplan(delay: Delay | null): Replanned {
  const [state, setState] = useState<(Omit<Replanned, 'pending'> & { key: string })>();
  const jobId = delay?.jobId;
  const days = delay?.days;
  const key = jobId && days ? JSON.stringify([jobId, days]) : undefined;
  useEffect(() => {
    if (!jobId || !days || !key) {
      setState(undefined);
      return;
    }
    let stale = false;
    replan({ jobId, days }).then(
      (result) => !stale && setState({ key, result }),
      (error) => !stale && setState({ key, error: error instanceof ApiError ? error.message : offline }),
    );
    return () => {
      stale = true;
    };
  }, [jobId, days, key]);
  if (!key) return { pending: false };
  if (state?.key === key) return { ...state, pending: false };
  // Keep the previous result on screen while the new delay is replanned, so the page does not remount.
  return { result: state?.result, pending: true };
}
