import { lazy, Suspense, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { divIcon, latLngBounds, type LatLngBounds, type Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { depthLabel, jobIcon, jobTone, toneClass } from '../format.ts';
import { dayDate, shortDayDate } from '../demo-date.ts';
import { usePlanData } from '../plan-data.tsx';
import { MAX_DELAY_DAYS } from '../../../shared/types.ts';
import type { Job, NewJob, Road, StreetPlanSummary } from '../api.ts';
import { Button, Icon, IconButton } from '../components/ui.tsx';
import { ConflictCheck } from '../components/ConflictCheck.tsx';

const StreetModel = lazy(() => import('../components/StreetModel.tsx').then((m) => ({ default: m.StreetModel })));

const field = 'w-full rounded border border-outline-variant bg-surface px-2 py-1.5';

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
  jobs,
}: {
  roadId: string | null;
  onSelect: (id: string) => void;
  roads: Road[];
  plans: StreetPlanSummary[];
  jobs: Job[];
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const planned = new Set(plans.map((plan) => plan.id));
  const bounds = useMemo(() => latLngBounds(roads.flatMap((road) => road.lines.flat())), [roads]);
  const [threeD, setThreeD] = useState(false);
  const byId = useMemo(() => new Map(roads.map((road) => [road.id, road])), [roads]);
  const assignments = jobs.map((job) => ({ roadId: job.streetId, jobId: job.id, startDay: job.readyDay ?? 0 }));
  const selectedRoad = roadId ? byId.get(roadId) : undefined;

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
            {[...planned].map((id) => {
              const line = byId.get(id)?.lines[0];
              const icons = jobs.filter((job) => job.streetId === id).map(jobIcon);
              return line?.length ? (
                <Marker
                  key={`${id}:${icons.join()}`}
                  position={line[Math.floor(line.length / 2)]}
                  icon={divIcon({ className: '', html: `<span class="map-badge">${icons.map((icon) => `<span class="icon icon-fill">${icon}</span>`).join('')}</span>` })}
                  keyboard={false}
                  eventHandlers={{ click: () => onSelect(id) }}
                />
              ) : null;
            })}
          </MapContainer>

          <div className="absolute right-4 bottom-8 z-[1000] flex items-center gap-2">
            <ZoomControls map={map} road={selectedRoad} bounds={bounds} />
          </div>

          {roadId && <div className="absolute top-4 right-4 z-[1000] max-h-[65%] overflow-auto">
            <ConflictCheck assignments={assignments.filter((assignment) => assignment.roadId === roadId)} jobs={jobs} />
          </div>}

          <div className="glass absolute top-4 left-4 z-[1000] flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <h1 className="text-title-md">Harita</h1>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <span className="text-body-sm text-on-surface-variant tabular-nums">{planned.size} planlı sokak</span>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={!selectedRoad}
              onClick={() => setThreeD(true)}
              className="flex min-h-[32px] items-center gap-1 rounded border border-outline-variant px-2 text-label-lg disabled:opacity-40"
            >
              <Icon name="view_in_ar" className="text-[18px]" />
              3B görünüm
            </button>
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
          {threeD && selectedRoad && (
            <Suspense fallback={null}>
              <StreetModel key={selectedRoad.id} road={selectedRoad} allJobs={jobs} onClose={() => setThreeD(false)} />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}

// Shown in the app's right rail, beside the content sheet: a street picked on the map, then a job and its start date.
export function MapPanel({
  roadId,
  onRoadChange,
  roads,
  jobs,
  onAssign,
  onCreate,
  onViewPlan,
}: {
  roadId: string | null;
  onRoadChange: (id: string) => void;
  roads: Road[];
  jobs: Job[];
  onAssign: (roadId: string, jobId: string, startDay: number) => Promise<unknown>;
  onCreate?: (input: NewJob) => Promise<unknown>;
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
  const [startDay, setStartDay] = useState(0);
  const { startDate, agencies } = usePlanData();
  const job = free.find((j) => j.id === jobId);
  const canAssign = !!road && !!job;
  const endDay = startDay + (job?.durationDays ?? 1) - 1;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!road || !canAssign || saving) return;
    setSaving(true);
    setError(undefined);
    try { await onAssign(road.id, jobId, startDay); setJobId(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Atama kaydedilemedi.'); }
    finally { setSaving(false); }
  };

  return (
    <section aria-label="Sokağa iş ata" className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1 border-b border-black/10 pb-4">
          <h2 className="text-headline-md">{road?.name ?? 'Sokak seçilmedi'}</h2>
          <p className="flex items-center gap-1 text-body-sm text-on-surface-variant">
            <Icon name={road ? 'location_on' : 'touch_app'} className="text-[16px]" />
            {road ? 'Değiştirmek için haritada başka bir sokağa dokunun.' : 'Haritadan bir sokak seçin.'}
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
          <fieldset disabled={!road} className="grid grid-cols-2 gap-2">
            <legend className="text-label-sm">İş türü</legend>
            {jobs.map((item) => (
              <label key={item.id} className="flex cursor-pointer flex-col gap-1 rounded border border-outline-variant p-2 has-[:checked]:border-accent has-[:checked]:bg-accent-tint has-[:disabled]:opacity-40">
                <input type="radio" name="job" value={item.id} checked={jobId === item.id} disabled={!free.includes(item)}
                  onChange={() => setJobId(item.id)} className="sr-only" />
                <Icon name={jobIcon(item)} className="text-[18px]" />
                <span>{item.type}</span>
                <span className="text-label-sm">{item.durationDays} gün · {depthLabel[item.depth]}</span>
              </label>
            ))}
          </fieldset>
          <div role="status" aria-label="Seçilen tarih">
            {dayDate(startDate, startDay)}{job && <span>Bitiş {dayDate(startDate, endDay)}</span>}
          </div>
          <input type="range" min={0} max={MAX_DELAY_DAYS} value={startDay} disabled={!road}
            aria-label="Başlangıç tarihi" aria-valuetext={dayDate(startDate, startDay)}
            onChange={(event) => setStartDay(event.currentTarget.valueAsNumber)} />
          <Button type="submit" disabled={!canAssign || saving} className="w-full disabled:opacity-40">
            İşi Ata
          </Button>
        </form>
        {road && onCreate && (
          <details className="rounded border border-outline-variant p-3">
            <summary>Bu sokağa yeni sentetik iş ekle</summary>
            <form className="mt-3 flex flex-col gap-2" onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const fields = new FormData(form);
              setSaving(true);
              setError(undefined);
              try {
                await onCreate({
                  streetId: road.id, agencyId: String(fields.get('agency')), type: String(fields.get('name')),
                  depth: String(fields.get('depth')) as Job['depth'],
                  depthMeters: fields.get('meters') ? Number(fields.get('meters')) : undefined,
                  urgent: fields.has('urgent'),
                  finalAsphalt: fields.has('finalAsphalt'),
                  plannedDay: fields.has('future') ? startDay : undefined,
                  durationDays: Number(fields.get('duration')), cost: Number(fields.get('cost')), startDay,
                });
                form.reset();
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : 'İş kaydedilemedi.');
              } finally {
                setSaving(false);
              }
            }}>
              <label>İş adı<input className={field} name="name" required maxLength={120} /></label>
              <label>Kurum<select className={field} name="agency" required>
                {agencies.map((agency) => <option key={agency.id} value={agency.id}>{agency.name}</option>)}
              </select></label>
              <label>Derinlik<select className={field} name="depth">
                <option value="shallow">Sığ</option><option value="deep">Derin</option><option value="surface">Yüzey</option>
              </select></label>
              <label>Süre (gün)<input className={field} name="duration" type="number" min={1} max={365} required /></label>
              <label>Tahmini maliyet (TL)<input className={field} name="cost" type="number" min={0} step="0.01" required /></label>
              <label>Derinlik (m)<input className={field} name="meters" type="number" min={0} step="0.01" /></label>
              <label><input name="urgent" type="checkbox" /> Acil</label>
              <label><input name="finalAsphalt" type="checkbox" /> Nihai asfalt</label>
              <label><input name="future" type="checkbox" /> {dayDate(startDate, startDay)} tarihinde ayrı iş</label>
              <Button type="submit" disabled={saving}>İşi oluştur ve ata</Button>
            </form>
          </details>
        )}

        {assigned.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Atanan İşler</h3>
            <ul aria-label="Atanan işler" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {assigned.map((j) => {
                  return (
                    <motion.li
                      key={j.id}
                      layout
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                      className="flex items-center justify-between gap-2 rounded border border-outline-variant bg-surface p-3 shadow-tile"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon name={jobIcon(j)} className={`text-[18px] ${toneClass[jobTone(j)].text}`} fill />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-title-md">{j.type}</span>
                          <span className="text-body-sm text-on-surface-variant tabular-nums">
                            {shortDayDate(startDate, j.readyDay ?? 0)} – {shortDayDate(startDate, (j.readyDay ?? 0) + j.durationDays - 1)}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 text-label-lg tabular-nums">{j.durationDays} gün</span>
                    </motion.li>
                  );
                })}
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
