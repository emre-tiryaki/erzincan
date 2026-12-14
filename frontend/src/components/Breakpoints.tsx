import { useEffect, useState } from 'react';
import { fetchBreakpoints, type Breakpoint, type BreakpointsData, type Option } from '../api.ts';
import { Badge } from './ui.tsx';

const tone = { absorbed: 'success', delayed: 'warning', 'extra-digs': 'warning', 'winter-ban': 'danger', unavailable: 'danger' } as const;

// Early warning before a delay: what happens to the plan if the job is delayed 0–60 days.
export function Breakpoints({ jobId }: { jobId: string }) {
  const [data, setData] = useState<BreakpointsData>();
  const [error, setError] = useState(false);
  const [days, setDays] = useState(0);
  const [choice, setChoice] = useState<Option['id'] | ''>('');

  useEffect(() => {
    let live = true;
    setData(undefined);
    setError(false);
    fetchBreakpoints(jobId, choice || undefined).then(
      (d) => live && setData(d),
      () => live && setError(true),
    );
    return () => {
      live = false;
    };
  }, [jobId, choice]);

  const inBand = (b: Breakpoint) => b.fromDays <= days && days <= b.toDays;
  const current = data?.bands.find(inBand);

  return (
    <section aria-label="Kırılma noktası analizi" className="flex flex-col gap-3">
      <span className="text-label-sm text-on-surface-variant">Kırılma noktaları (öneri)</span>
      <label>
        İncelenen seçenek
        <select className="ml-2" value={choice} onChange={(event) => setChoice(event.target.value as Option['id'] | '')}>
          <option value="">Kurallara uygun en düşük maliyet</option>
          {(['A', 'B', 'C', 'D'] as const).map((id) => <option key={id} value={id}>{id}</option>)}
        </select>
      </label>
      {error && <p role="alert">Kırılma noktaları yüklenemedi.</p>}
      {!error && !data && <p>Kırılma noktaları hesaplanıyor…</p>}
      {data && <>
      <input
        type="range"
        min={0}
        max={data.maxDays}
        value={days}
        aria-label="Gecikme senaryosu"
        onChange={(e) => setDays(Number(e.target.value))}
        className="w-full accent-accent"
      />
      <p className="text-body-md tabular-nums" aria-live="polite">
        {days} gün gecikirse: {current?.label}
      </p>
      <ul aria-label="Kırılma noktaları" className="flex flex-col gap-2">
        {data.bands.map((b) => (
          <li
            key={b.fromDays}
            aria-current={inBand(b) ? 'true' : undefined}
            className={`flex items-center justify-between gap-2 rounded px-2 py-1 ${inBand(b) ? 'bg-surface-variant' : ''}`}
          >
            <span className="text-body-sm tabular-nums">
              {b.fromDays}–{b.toDays} gün
            </span>
            <Badge tone={tone[b.kind]}>{b.label}</Badge>
          </li>
        ))}
      </ul>
      </>}
    </section>
  );
}
