import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { divIcon, latLngBounds, type LeafletEvent, type Map as LeafletMap, type Path } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { jobIcon, jobTone, toneClass } from '../format.ts';
import { shortDayDate } from '../demo-date.ts';
import { go } from '../route.ts';
import { usePlanData } from '../plan-data.tsx';
import type { Job, PlanData, Street } from '../api.ts';
import { Button, Icon, IconButton } from '../components/ui.tsx';

// Map view with no streets in the database: Erzincan city centre.
const CENTER: [number, number] = [39.746, 39.492];

const boundsOf = (streets: Street[]) => {
  const points = streets.flatMap((s) => s.lines.flat());
  return points.length ? latLngBounds(points) : undefined;
};

interface StreetJob {
  job: Job;
  startDay: number;
  endDay: number; // exclusive
}

// The street's jobs from the database: those in the initial plan and the later dated ones, by start day.
export const jobsOnStreet = ({ jobs, plan, futureJobs }: PlanData, streetId: string | null): StreetJob[] => [
  ...plan.jobs.flatMap((s) => {
    const job = jobs.find((j) => j.id === s.jobId && j.streetId === streetId);
    return job ? [{ job, startDay: s.startDay, endDay: s.endDay }] : [];
  }),
  ...futureJobs
    .filter((j) => j.streetId === streetId && j.plannedDay !== undefined)
    .map((job) => ({ job, startDay: job.plannedDay!, endDay: job.plannedDay! + job.durationDays })),
].sort((a, b) => a.startDay - b.startDay);

// Badge anchor: the middle point of the street's longest line.
const midpoint = (r: Street) => {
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
  const { streets } = usePlanData();
  const road = streets.find((s) => s.id === roadId);
  const target = boundsOf(road ? [road] : streets);
  return (
    <>
      <IconButton icon="add" label="Yakınlaştır" onClick={() => map?.zoomIn()} />
      <IconButton icon="remove" label="Uzaklaştır" onClick={() => map?.zoomOut()} />
      <IconButton
        icon="my_location"
        label="Seçili sokağa ortala"
        onClick={() => (target ? map?.flyToBounds(target, { padding: [48, 48], duration: 0.5 }) : map?.flyTo(CENTER, 14))}
      />
    </>
  );
}

export function MapPage({ roadId, onSelect }: { roadId: string | null; onSelect: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const data = usePlanData();
  const { streets } = data;
  const bounds = boundsOf(streets);
  const iconsOn = (id: string) => jobsOnStreet(data, id).map((w) => jobIcon(w.job));
  const planned = streets.filter((s) => iconsOn(s.id).length > 0);

  return (
    <div className="flex min-h-screen flex-1">
      <div className="flex flex-1 p-6">
        <div className="relative isolate flex-1 overflow-hidden rounded-lg border border-outline-variant shadow-card">
          <MapContainer
            {...(bounds ? { bounds, boundsOptions: { padding: [32, 32] } } : { center: CENTER, zoom: 14 })}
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
            {streets.map((r) => {
              const selected = r.id === roadId;
              const color = selected ? '#007AFF' : planned.includes(r) ? '#FF9500' : '#8E8E93';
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
            {planned
              .filter((r) => r.lines.length > 0)
              .map((r) => (
                <Marker
                  key={`${r.id}:${iconsOn(r.id).join()}`}
                  position={midpoint(r)}
                  icon={badge(iconsOn(r.id))}
                  keyboard={false}
                  eventHandlers={{ click: () => onSelect(r.id) }}
                />
              ))}
          </MapContainer>

          <div className="absolute right-4 bottom-8 z-[1000] flex items-center gap-2">
            <ZoomControls map={map} roadId={roadId} />
          </div>

          <div className="glass absolute top-4 left-4 z-[1000] flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <h1 className="text-title-md">Harita</h1>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <span className="text-body-sm text-on-surface-variant tabular-nums">{planned.length} planlı sokak</span>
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

// Shown in the app's right rail, beside the content sheet: the street picked on the map and its jobs in the database.
export function MapPanel({ roadId }: { roadId: string | null }) {
  const data = usePlanData();
  const { startDate } = data;
  const road = data.streets.find((s) => s.id === roadId);
  const onRoad = jobsOnStreet(data, roadId);

  return (
    <section aria-label="Sokak işleri" className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1 border-b border-black/10 pb-4">
          <h2 className="text-headline-md">{road?.name ?? 'Sokak seçilmedi'}</h2>
          <p className="flex items-center gap-1 text-body-sm text-on-surface-variant">
            <Icon name={road ? 'location_on' : 'touch_app'} className="text-[16px]" />
            {road ? 'Değiştirmek için haritada başka bir sokağa dokunun.' : 'Haritadan bir sokak seçin.'}
          </p>
        </header>

        {road && onRoad.length === 0 && (
          <p className="text-body-md text-on-surface-variant">Bu sokakta kayıtlı iş yok.</p>
        )}

        {onRoad.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-label-sm tracking-wide text-on-surface-variant uppercase">Kayıtlı İşler</h3>
            <ul aria-label="Kayıtlı işler" className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {onRoad.map(({ job: j, startDay, endDay }) => (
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
                          {shortDayDate(startDate, startDay)} – {shortDayDate(startDate, endDay - 1)}
                        </span>
                      </span>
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
        <Button variant="secondary" className="w-full" onClick={() => go('plan')}>
          Planı Gör
        </Button>
      </div>
    </section>
  );
}
