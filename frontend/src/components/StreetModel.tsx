import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bounds, Edges, Html, OrbitControls, Outlines } from '@react-three/drei';
import type { Job, Road } from '../api.ts';
import { dayDate } from '../demo-date.ts';
import { usePlanData } from '../plan-data.tsx';
import { ConflictNote, meters } from './ConflictCheck.tsx';
import { IconButton } from './ui.tsx';
import { BLOCK, streetModel, type Pipe } from './street-model.ts';

const RED = '#FF3B30';

function Scene({
  pipes,
  selected,
  onPick,
}: {
  pipes: Pipe[];
  selected: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[12, 20, 10]} intensity={1.2} />
      <Bounds fit clip observe margin={1.05}>
        {/* Asphalt on top, a see-through block of soil below. */}
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[BLOCK.length, 0.1, BLOCK.width]} />
          <meshStandardMaterial color="#3A3A3C" transparent opacity={0.35} />
          <Edges color="#1D1D1F" />
        </mesh>
        <mesh position={[0, -BLOCK.depth / 2, 0]}>
          <boxGeometry args={[BLOCK.length, BLOCK.depth, BLOCK.width]} />
          <meshStandardMaterial color="#A1795A" transparent opacity={0.18} depthWrite={false} />
          <Edges color="#7A5A40" />
        </mesh>
        {[0, 1, 2, 3].map((d) => (
          <Html key={d} position={[BLOCK.length / 2, -d, BLOCK.width / 2]} center>
            <span className="street-model-label text-on-surface-variant">{d} m</span>
          </Html>
        ))}
        {pipes.map((p) => {
          const active = selected === p.job.id;
          return (
            <group key={p.job.id} position={[0, -p.depth, p.x]}>
              <mesh
                rotation={[0, 0, Math.PI / 2]}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  onPick(p.job.id);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(p.job.id);
                }}
              >
                <cylinderGeometry args={[p.radius, p.radius, BLOCK.length, 24]} />
                <meshStandardMaterial
                  color={p.conflicts.length ? RED : p.color}
                  emissive={p.conflicts.length ? RED : '#000000'}
                  emissiveIntensity={p.conflicts.length ? 0.35 : 0}
                />
                {(p.future || active) && (
                  <Outlines thickness={active ? 4 : 2.5} color={active ? '#007AFF' : '#FFFFFF'} />
                )}
              </mesh>
              {active && (
                <Html position={[-BLOCK.length / 2 - 0.4, 0, 0]} style={{ transform: 'translateX(-100%)' }}>
                  <span className={`street-model-label ${p.conflicts.length ? 'text-danger-text' : ''}`}>
                    {p.job.type} · {meters(p.depth)}
                  </span>
                </Html>
              )}
            </group>
          );
        })}
      </Bounds>
      <OrbitControls target={[0, -1.2, 0]} makeDefault />
    </>
  );
}

// A street's underground as a stand-alone 3D model: no map, no buildings, only the lines at their real depths.
export function StreetModel({ road, allJobs, onClose }: { road: Road; allJobs?: Job[]; onClose: () => void }) {
  const { jobs, futureJobs, agencies, plan, startDate } = usePlanData();
  const all = allJobs ?? [...jobs, ...futureJobs];
  const { pipes } = streetModel(all.filter((j) => j.streetId === road.id));
  const [selected, setSelected] = useState<string | null>(null);
  const pipe = pipes.find((p) => p.job.id === selected);
  const start = pipe && (pipe.job.plannedDay ?? plan.jobs.find((s) => s.jobId === pipe.job.id)?.startDay);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${road.name} 3B modeli`}
        className="flex h-full max-h-[820px] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface shadow-card"
      >
        <header className="flex items-center justify-between gap-4 border-b border-outline-variant px-5 py-3">
          <div className="flex flex-col">
            <h2 className="text-title-md">{road.name} · 3B altyapı modeli</h2>
            <span className="text-body-sm text-on-surface-variant">
              Bu sokakta kayıtlı hatlar, gerçek derinliklerinde. Bu bir öneridir; karar AYKOME'nindir.
            </span>
          </div>
          <IconButton icon="close" label="Kapat" onClick={onClose} />
        </header>
        <div className="flex min-h-0 flex-1">
          <div className="relative flex-1 bg-gradient-to-b from-[#EEF3F8] to-[#D9E2EA]">
            <Canvas camera={{ position: [34, 9, 22], fov: 40 }}>
              <Scene pipes={pipes} selected={selected} onPick={setSelected} />
            </Canvas>
            <span className="absolute bottom-3 left-3 rounded bg-surface/80 px-2 py-1 text-label-sm text-on-surface-variant">
              Sürükle: döndür · Tekerlek: yakınlaş · Sağ tık + sürükle: kaydır
            </span>
          </div>
          <aside className="flex w-80 flex-col gap-3 overflow-y-auto border-l border-outline-variant p-4">
            <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Hatlar</h3>
            {pipes.length === 0 && <p className="text-body-sm text-on-surface-variant">Bu sokakta kayıtlı hat yok.</p>}
            <ul aria-label="Hatlar" className="flex flex-col gap-1">
              {pipes.map((p) => (
                <li key={p.job.id}>
                  <button
                    type="button"
                    aria-pressed={selected === p.job.id}
                    onClick={() => setSelected(p.job.id)}
                    className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-body-sm ${
                      p.conflicts.length ? 'bg-danger-tint text-danger-text' : 'bg-success-tint text-success-text'
                    } ${selected === p.job.id ? 'ring-2 ring-accent' : ''}`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ background: p.color }}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{p.job.type}</span>
                    {p.future && (
                      <span className="rounded bg-surface px-1 text-label-sm text-on-surface">İleri tarihli</span>
                    )}
                    <span className="shrink-0 tabular-nums">{meters(p.depth)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {pipe ? (
              <div
                role="status"
                aria-label="Hat detayı"
                className="flex flex-col gap-1 rounded border border-outline-variant p-3"
              >
                <span className="text-title-md">{pipe.job.type}</span>
                <span className="text-body-sm text-on-surface-variant">
                  {agencies.find((a) => a.id === pipe.job.agencyId)?.name}
                </span>
                <span className="text-body-sm tabular-nums">Derinlik: {meters(pipe.depth)}</span>
                {start !== undefined && (
                  <span className="text-body-sm">
                    {pipe.future ? 'İleri tarihli kazı' : 'Plan başlangıcı'}: {dayDate(startDate, start)}
                  </span>
                )}
                {pipe.conflicts.length > 0 && <ConflictNote conflicts={pipe.conflicts} jobs={all} />}
              </div>
            ) : (
              pipes.length > 0 && (
                <p className="text-body-sm text-on-surface-variant">
                  Ayrıntı için modelde bir hattın üzerine gelin ya da listeden seçin.
                </p>
              )
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
