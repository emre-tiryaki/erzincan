import { lazy, Suspense, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { divIcon, latLngBounds, type LeafletEvent, type Map as LeafletMap, type Path } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { depthLabel, jobIcon, jobTone, toneClass } from '../format.ts';
import { dayDate, shortDayDate } from '../demo-date.ts';
import { go } from '../route.ts';
import { usePlanData } from '../plan-data.tsx';
import { MAX_START_DAY, roadById, roads, type Assignment, type Road } from '../data/roads.ts';
import { Button, Icon, IconButton } from '../components/ui.tsx';
import { ConflictCheck, conflictsFor } from '../components/ConflictCheck.tsx';

// deck.gl is large: load the 3D view only when it is opened.
const DepthView = lazy(() => import('../components/DepthView.tsx').then((m) => ({ default: m.DepthView })));

const bounds = latLngBounds(roads.flatMap((r) => r.lines.flat()));

// Badge anchor: the middle point of the street's longest line.
const midpoint = (r: Road) => {
  const line = r.lines.reduce((a, b) => (b.length > a.length ? b : a));
  return line[Math.floor(line.length / 2)];
};

// Job icons of one street, drawn on the map as a small glass pill.
const badge = (icons: string[]) =>
  divIcon({
    className: '',
    iconSize: undefined,
    html: `<span class="map-badge">${icons.map((i) => `<span class="icon icon-fill">${i}</span>`).join('')}</span>`,
  });

// Leaflet draws streets as bare SVG paths; make each one a keyboard-reachable, named button.
const asButton = (name: string, select: () => void) => (e: LeafletEvent) => {
  const el = (e.target as Path).getElement();
  if (!el) return;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', name);
  el.setAttribute('tabindex', '0');
  el.addEventListener('keydown', (k) => {
    const key = (k as KeyboardEvent).key;
    if (key === 'Enter' || key === ' ') {
      k.preventDefault();
      select();
    }
  });
};

function ZoomControls({ map, roadId }: { map: LeafletMap | null; roadId: string | null }) {
  const road = roadById(roadId);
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
  assignments,
}: {
  roadId: string | null;
  onSelect: (id: string) => void;
  assignments: Assignment[];
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const planned = new Set(assignments.map((a) => a.roadId));
  const { jobs } = usePlanData();
  const iconsOn = (id: string) =>
    assignments
      .filter((a) => a.roadId === id)
      .sort((a, b) => a.startDay - b.startDay)
      .flatMap((a) => {
        const j = jobs.find((x) => x.id === a.jobId);
        return j ? [jobIcon(j)] : [];
      });
  const [threeD, setThreeD] = useState(false);
  const { of } = conflictsFor(jobs, assignments);
  const depthItems = assignments.flatMap((a) => {
    const road = roadById(a.roadId);
    const job = jobs.find((j) => j.id === a.jobId);
    return road && job ? [{ road, job, conflict: of(a).length > 0 }] : [];
  });

  return (
    <div className="flex min-h-screen flex-1">
      <div className="flex flex-1 p-6">
        <div className="relative isolate flex-1 overflow-hidden rounded-lg border border-outline-variant shadow-card">
          {threeD ? (
            <Suspense fallback={null}>
              <DepthView items={depthItems} roadId={roadId} onSelect={onSelect} />
            </Suspense>
          ) : (
          <MapContainer
            bounds={bounds}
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
                    add: asButton(r.name, () => onSelect(r.id)),
                    mousedown: () => onSelect(r.id),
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
              const r = roadById(id);
              return r ? (
                <Marker
                  key={`${id}:${iconsOn(id).join()}`}
                  position={midpoint(r)}
                  icon={badge(iconsOn(id))}
                  keyboard={false}
                  eventHandlers={{ click: () => onSelect(id) }}
                />
              ) : null;
            })}
          </MapContainer>
          )}

          {!threeD && (
            <div className="absolute right-4 bottom-8 z-[1000] flex items-center gap-2">
              <ZoomControls map={map} roadId={roadId} />
            </div>
          )}

          <div className="absolute top-4 right-4 z-[1000]">
            <ConflictCheck assignments={assignments} />
          </div>

          <div className="glass absolute top-4 left-4 z-[1000] flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <h1 className="text-title-md">Harita</h1>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <span className="text-body-sm text-on-surface-variant tabular-nums">{planned.size} planlı sokak</span>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <button
              type="button"
              aria-pressed={threeD}
              onClick={() => setThreeD((v) => !v)}
              className={`flex min-h-[32px] items-center gap-1 rounded px-2 text-label-lg ${threeD ? 'bg-primary text-white' : 'border border-outline-variant'}`}
            >
              <Icon name="view_in_ar" className="text-[18px]" />
              3B görünüm
            </button>
          </div>

          {!threeD && (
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
          )}
        </div>
      </div>
    </div>
  );
}

// Shown in the app's right rail, beside the content sheet: a street picked on the map, then a job and its start date.
export function MapPanel({
  roadId,
  assignments,
  onAssign,
}: {
  roadId: string | null;
  assignments: Assignment[];
  onAssign: (a: Assignment) => void;
}) {
  const road = roadById(roadId);
  const { jobs, startDate } = usePlanData();
  const onRoad = assignments.filter((a) => a.roadId === roadId).sort((a, b) => a.startDay - b.startDay);
  const [jobId, setJobId] = useState('');
  const [startDay, setStartDay] = useState(0);
  const job = jobs.find((j) => j.id === jobId && !onRoad.some((a) => a.jobId === j.id));
  const canAssign = !!road && !!job;
  const endDay = startDay + (job?.durationDays ?? 1) - 1;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!road || !job) return;
    onAssign({ roadId: road.id, jobId: job.id, startDay });
    setJobId('');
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

        <form onSubmit={submit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span id="job-type" className="text-label-sm text-on-surface-variant">
              İş türü
            </span>
            <div role="radiogroup" aria-labelledby="job-type" className="grid grid-cols-2 gap-2">
              {jobs.map((j) => {
                const taken = onRoad.some((a) => a.jobId === j.id);
                const tone = toneClass[jobTone(j)];
                return (
                  <label
                    key={j.id}
                    className="pressable relative flex cursor-pointer flex-col gap-2 rounded border border-outline-variant bg-surface p-3 shadow-tile transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-tint has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
                  >
                    <input
                      type="radio"
                      name="job"
                      value={j.id}
                      checked={jobId === j.id}
                      disabled={!road || taken}
                      onChange={() => setJobId(j.id)}
                      className="sr-only"
                    />
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full ${tone.tint}`}>
                      <Icon name={jobIcon(j)} className="text-[18px]" fill />
                    </span>
                    <span className="text-label-lg leading-tight">{j.type}</span>
                    <span className="text-label-sm text-on-surface-variant tabular-nums">
                      {taken ? 'Atandı' : `${j.durationDays} gün · ${depthLabel[j.depth]}`}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-label-sm text-on-surface-variant">Başlangıç</span>
            <div role="status" aria-label="Seçilen tarih" className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="text-title-md">{dayDate(startDate, startDay)}</span>
              {job && (
                <span className="text-body-sm text-on-surface-variant">
                  Bitiş {dayDate(startDate, endDay)}
                </span>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={MAX_START_DAY}
              value={startDay}
              disabled={!road}
              aria-label="Başlangıç tarihi"
              aria-valuetext={dayDate(startDate, startDay)}
              onChange={(e) => setStartDay(Number(e.target.value))}
              className="w-full touch-pan-y accent-accent disabled:opacity-40"
            />
            <div className="flex justify-between text-label-sm text-on-surface-variant tabular-nums">
              <span>{shortDayDate(startDate, 0)}</span>
              <span>{startDay === 0 ? 'Plan başlangıcı' : `+${startDay} gün`}</span>
              <span>{shortDayDate(startDate, MAX_START_DAY)}</span>
            </div>
          </div>

          <Button type="submit" disabled={!canAssign} className="w-full disabled:opacity-40">
            İşi Ata
          </Button>
        </form>

        {onRoad.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Atanan İşler</h3>
            <ul aria-label="Atanan işler" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {onRoad.map((a) => {
                  const j = jobs.find((x) => x.id === a.jobId);
                  if (!j) return null;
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
                            {shortDayDate(startDate, a.startDay)} – {shortDayDate(startDate, a.startDay + j.durationDays - 1)}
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
        <Button variant="secondary" className="w-full" onClick={() => go('plan')}>
          Planı Gör
        </Button>
      </div>
    </section>
  );
}
