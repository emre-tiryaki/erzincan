import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { latLngBounds, type LatLngBounds, type Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { jobIcon, jobTone, toneClass } from '../format.ts';
import type { Job, Road, StreetPlanSummary } from '../api.ts';
import { Button, Icon, IconButton } from '../components/ui.tsx';


function ZoomControls({ map, road, bounds }: { map: LeafletMap | null; road?: Road; bounds: LatLngBounds }) {
  return (
    <>
      <IconButton icon="add" label="Yakınlaştır" onClick={() => map?.zoomIn()} />
      <IconButton icon="remove" label="Uzaklaştır" onClick={() => map?.zoomOut()} />
      <IconButton
        icon="my_location"
        label="Seçili sokağa ortala"
        onClick={() => map?.flyToBounds(road ? latLngBounds(road.lines.flat()) : bounds, { padding: [48, 48], duration: 0.5 })}
      />
    </>
  );
}

export function MapPage({
  roadId,
  onSelect,
  roads,
  plans,
}: {
  roadId: string | null;
  onSelect: (id: string) => void;
  roads: Road[];
  plans: StreetPlanSummary[];
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const planned = new Set(plans.map((plan) => plan.id));
  const bounds = useMemo(() => latLngBounds(roads.flatMap((road) => road.lines.flat())), [roads]);

  return (
    <div className="flex min-h-screen flex-1">
      <div className="flex flex-1 p-6">
        <div className="relative isolate flex-1 overflow-hidden rounded-lg border border-outline-variant shadow-card">
          <MapContainer
            bounds={bounds.isValid() ? bounds : latLngBounds([[39.47, 39.03], [39.95, 39.82]])}
            preferCanvas
            boundsOptions={{ padding: [32, 32] }}
            zoomControl={false}
            ref={setMap}
            className="absolute inset-0 h-full w-full"
            aria-label="Erzincan sokak haritası"
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              maxZoom={19}
            />
            {roads.map((r) => {
              const selected = r.id === roadId;
              const color = selected ? '#007AFF' : planned.has(r.id) ? '#FF9500' : '#8E8E93';
              const lift = selected || hover === r.id ? 2 : 0;
              return (
                <Polyline
                  key={r.id}
                  positions={r.lines}
                  pathOptions={{ color, weight: (selected ? 7 : 5) + lift, opacity: selected ? 1 : 0.75, lineCap: 'round' }}
                  eventHandlers={{
                    click: () => onSelect(r.id),
                    mouseover: () => setHover(r.id),
                    mouseout: () => setHover((h) => (h === r.id ? null : h)),
                  }}
                >
                  <Tooltip sticky direction="top" offset={[0, -8]}>
                    {r.name}
                  </Tooltip>
                </Polyline>
              );
            })}
          </MapContainer>

          <div className="absolute right-4 bottom-8 z-[1000] flex items-center gap-2">
            <ZoomControls map={map} road={roads.find((road) => road.id === roadId)} bounds={bounds} />
          </div>

          <div className="glass absolute top-4 left-4 z-[1000] flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <h1 className="text-title-md">Harita</h1>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <span className="text-body-sm text-on-surface-variant tabular-nums">{planned.size} planlı sokak</span>
          </div>

          <div className="glass absolute bottom-8 left-4 z-[1000] flex items-center gap-4 rounded border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <span className="flex items-center gap-1 text-label-sm">
              <span className="inline-block h-1.5 w-3 rounded-full bg-accent" aria-hidden="true" />
              Seçili sokak
            </span>
            <span className="flex items-center gap-1 text-label-sm text-on-surface-variant">
              <span className="inline-block h-1.5 w-3 rounded-full bg-[#FF9500]" aria-hidden="true" />
              Planlı çalışma
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const field =
  'min-h-[44px] w-full rounded border border-outline bg-surface px-3 text-body-md text-on-surface shadow-control focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none';

// Shown in the app's right rail, beside the content sheet: pick a street, then a job for it.
export function MapPanel({
  roadId,
  onRoadChange,
  roads,
  jobs,
  onAssign,
  onViewPlan,
}: {
  roadId: string | null;
  onRoadChange: (id: string) => void;
  roads: Road[];
  jobs: Job[];
  onAssign: (roadId: string, jobId: string) => Promise<unknown>;
  onViewPlan: () => void;
}) {
  const road = roads.find((item) => item.id === roadId);
  const assigned = jobs.filter((job) => job.streetId === roadId);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const found = roads.filter((item) => item.name.toLocaleLowerCase('tr').includes(search.trim().toLocaleLowerCase('tr'))).slice(0, 100);
  if (road && !found.includes(road)) found.unshift(road);
  const free = jobs.filter((j) => !assigned.includes(j));
  const [jobId, setJobId] = useState('');
  const canAssign = !!road && free.some((j) => j.id === jobId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!road || !canAssign || saving) return;
    setSaving(true);
    setError(undefined);
    try { await onAssign(road.id, jobId); setJobId(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Atama kaydedilemedi.'); }
    finally { setSaving(false); }
  };

  return (
    <section aria-label="Sokağa iş ata" className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1 border-b border-black/10 pb-4">
          <h2 className="text-headline-md">{road?.name ?? 'Sokak seçilmedi'}</h2>
          <p className="text-body-sm text-on-surface-variant">
            {road ? 'Erzincan Merkez' : 'Haritadan bir sokak seçin ya da listeden bulun.'}
          </p>
        </header>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">Sokak ara<input className={field} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          {error && <p role="alert">{error}</p>}
          <label className="flex flex-col gap-1">
            <span className="text-label-sm text-on-surface-variant">Sokak</span>
            <select className={field} value={roadId ?? ''} onChange={(e) => onRoadChange(e.target.value)}>
              <option value="" disabled>
                Sokak seçin
              </option>
              {found.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-sm text-on-surface-variant">İş</span>
            <select className={field} value={jobId} disabled={!road} onChange={(e) => setJobId(e.target.value)}>
              <option value="" disabled>
                İş seçin
              </option>
              {free.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.type}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={!canAssign || saving} className="w-full disabled:opacity-40">
            İşi Ata
          </Button>
        </form>

        {assigned.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Atanan İşler</h3>
            <ul aria-label="Atanan işler" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {assigned.map((j) => (
                  <motion.li
                    key={j.id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                    className="flex items-center justify-between gap-2 rounded border border-outline-variant bg-surface p-3 shadow-tile"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon name={jobIcon(j)} className={`text-[18px] ${toneClass[jobTone(j)].text}`} />
                      <span className="truncate text-title-md">{j.type}</span>
                    </span>
                    <span className="shrink-0 text-label-lg tabular-nums">{j.durationDays} gün</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-black/10 pt-4">
        <Button variant="secondary" className="w-full" onClick={onViewPlan}>
          Planı Gör
        </Button>
      </div>
    </section>
  );
}
