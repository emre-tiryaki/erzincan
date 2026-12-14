import { useEffect, useState } from 'react';
import { getPlan, type PlanResponse } from './api.ts';

export default function App() {
  const [data, setData] = useState<PlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPlan()
      .then(setData)
      .catch(() => setError('Plan yüklenemedi. Backend çalışıyor mu?'));
  }, []);

  return (
    <main>
      <h1>Kazı Orkestratörü</h1>
      {error && <p role="alert">{error}</p>}
      {!error && !data && <p>Plan yükleniyor…</p>}
      {data && (
        <ul>
          {data.plan.jobs.map(({ jobId }) => (
            <li key={jobId}>{data.jobs.find((job) => job.id === jobId)?.type ?? jobId}</li>
          ))}
        </ul>
      )}
    </main>
  );
}
