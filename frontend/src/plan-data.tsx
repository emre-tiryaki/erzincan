import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, fetchPlan, replan, type Delay, type ReplanResult, type PlanData } from './api.ts';
import { Icon } from './components/ui.tsx';

const PlanDataContext = createContext<PlanData | null>(null);
export const PlanDataProvider = PlanDataContext.Provider;

// Jobs and the initial plan from GET /plan, loaded once by PlanDataLoader.
export function usePlanData(): PlanData {
  const data = useContext(PlanDataContext);
  if (!data) throw new Error('usePlanData needs PlanDataLoader');
  return data;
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

export function PlanDataLoader({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PlanData | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    fetchPlan().then(setData, () => setError(offline));
  }, []);
  return data ? <PlanDataProvider value={data}>{children}</PlanDataProvider> : <Notice error={error} />;
}

export type Replanned = { result?: ReplanResult; error?: string; pending: boolean };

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
  return { pending: true };
}
