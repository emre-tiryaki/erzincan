import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { divIcon, latLngBounds, type LeafletEvent, type Map as LeafletMap, type Path } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { depthLabel, jobIcon, jobKinds, jobTone, toneClass } from '../format.ts';
import { dayDate, shortDayDate } from '../demo-date.ts';
import { go } from '../route.ts';
import { usePlanData, useSetPlanData } from '../plan-data.tsx';
import {
  ApiError,
  createJob,
  loadDemo,
  previewJob,
  type Job,
  type JobPreview,
  type NewJob,
  type PlanData,
  type Street,
} from '../api.ts';
import { Button, Icon, IconButton } from '../components/ui.tsx';
import { ConflictCheck } from '../components/ConflictCheck.tsx';
import { DayDial } from '../components/DayDial.tsx';

// Agency dropdown value that asks for a new agency name.
const NEW_AGENCY = '__new__';

// Latest start day the map form offers, counted from the plan's start date.
const MAX_START_DAY = 90;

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
  const bounds = useMemo(() => boundsOf(streets), [streets]);
  const icons = useMemo(
    () => {
      const result = new Map<string, string[]>();
      const streetIds = new Set([...data.jobs, ...data.futureJobs].map((job) => job.streetId));
      for (const id of streetIds) result.set(id, jobsOnStreet(data, id).map((work) => jobIcon(work.job)));
      return result;
    },
    [data],
  );
  const planned = streets.filter((s) => icons.get(s.id)?.length);
  const [streetQuery, setStreetQuery] = useState('');
  const query = streetQuery.trim().toLocaleLowerCase('tr-TR');
  const matches = query ? streets.filter((street) => street.name.toLocaleLowerCase('tr-TR').includes(query)) : [];
  const setPlanData = useSetPlanData();
  const [demoError, setDemoError] = useState<string>();
  const empty = data.jobs.length === 0 && data.futureJobs.length === 0;

  return (
    <div className="flex min-h-screen flex-1">
      <div className="flex flex-1 p-6">
        <div className="relative isolate flex-1 overflow-hidden rounded-lg border border-outline-variant shadow-card">
          <MapContainer
            {...(bounds ? { bounds, boundsOptions: { padding: [32, 32] } } : { center: CENTER, zoom: 14 })}
            maxBounds={bounds?.pad(0.2)}
            minZoom={11}
            maxZoom={19}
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
              const color = selected ? '#007AFF' : icons.get(r.id)?.length ? '#FF9500' : '#8E8E93';
              const lift = selected || hover === r.id ? 2 : 0;
              return (
                <Polyline
                  key={r.id}
                  positions={r.lines}
                  pathOptions={{ color, weight: (selected ? 7 : 5) + lift, opacity: selected ? 1 : 0.75, lineCap: 'round' }}
                  eventHandlers={{
                    add: asButton(r.name, () => onSelect(r.id)),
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
            {planned
              .filter((r) => r.lines.length > 0)
              .map((r) => (
                <Marker
                  key={`${r.id}:${icons.get(r.id)!.join()}`}
                  position={midpoint(r)}
                  icon={badge(icons.get(r.id)!)}
                  keyboard={false}
                  eventHandlers={{ click: () => onSelect(r.id) }}
                />
              ))}
          </MapContainer>

          <div className="absolute right-4 bottom-8 z-[1000] flex items-center gap-2">
            <ZoomControls map={map} roadId={roadId} />
          </div>

          <div className="glass absolute top-20 left-4 z-[1000] w-64 rounded-lg border border-outline-variant bg-surface/95 p-2 shadow-card">
            <input
              type="search"
              aria-label="Sokak veya cadde ara"
              placeholder="Sokak veya cadde ara"
              className={field}
              value={streetQuery}
              onChange={(event) => setStreetQuery(event.target.value)}
            />
            {query && (matches.length ? (
              <ul aria-label="Sokak arama sonuçları" className="mt-1 max-h-56 overflow-y-auto">
                {matches.map((street) => (
                  <li key={street.id}>
                    <button
                      type="button"
                      className="w-full rounded px-2 py-2 text-left text-body-sm hover:bg-accent-tint"
                      onClick={() => {
                        onSelect(street.id);
                        setStreetQuery('');
                        const target = boundsOf([street]);
                        if (target) map?.flyToBounds(target, { padding: [48, 48], maxZoom: 17 });
                      }}
                    >
                      {street.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p role="status" className="px-2 py-2 text-body-sm">Sokak bulunamadı.</p>)}
          </div>

          <div className="absolute top-4 right-4 z-[1000]">
            <ConflictCheck />
          </div>

          <div className="glass absolute top-4 left-4 z-[1000] flex items-center gap-4 rounded-lg border border-outline-variant bg-surface/80 px-4 py-2 shadow-card backdrop-blur-md">
            <h1 className="text-title-md">Harita</h1>
            <span className="h-4 w-px bg-outline-variant" aria-hidden="true" />
            <span className="text-body-sm text-on-surface-variant tabular-nums">{planned.length} planlı sokak</span>
            {empty && (
              <button
                type="button"
                onClick={async () => {
                  setDemoError(undefined);
                  try {
                    setPlanData(await loadDemo());
                  } catch (e) {
                    setDemoError(e instanceof ApiError ? e.message : 'Demo verisi yüklenemedi.');
                  }
                }}
                className="flex min-h-[32px] items-center gap-1 rounded border border-outline-variant px-2 text-label-lg"
              >
                <Icon name="science" className="text-[18px]" />
                Demo verisini yükle
              </button>
            )}
            {demoError && (
              <span role="alert" className="text-body-sm text-danger-text">
                {demoError}
              </span>
            )}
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
  'w-full rounded border border-outline-variant bg-surface px-3 py-2 text-body-md tabular-nums disabled:opacity-40';

// Form to define a job on the selected street; saved to the database with POST /jobs.
function JobForm({ road }: { road: Street | undefined }) {
  const { agencies, startDate, jobs } = usePlanData();
  const setPlanData = useSetPlanData();
  const [type, setType] = useState('');
  const [agencyChoice, setAgencyChoice] = useState('');
  const [newAgency, setNewAgency] = useState('');
  const agencyName = agencyChoice === NEW_AGENCY ? newAgency : agencyChoice;
  const [duration, setDuration] = useState('');
  const [cost, setCost] = useState('');
  const [startDay, setStartDay] = useState(0);
  // Default: the date is the earliest start in the initial plan; checked: a later dated job dug separately.
  const [separate, setSeparate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const kind = jobKinds.find((k) => k.type === type);
  const durationDays = Number(duration);
  const canSave =
    !!road && !!kind && agencyName.trim() !== '' && Number.isInteger(durationDays) && durationDays >= 1 && cost !== '' && Number(cost) >= 0;

  const job: NewJob | undefined =
    road && kind && canSave
      ? {
          streetId: road.id,
          agencyName: agencyName.trim(),
          type: kind.type,
          depth: kind.depth,
          depthMeters: kind.depthMeters,
          durationDays,
          cost: Number(cost),
          urgent: !!kind.urgent,
          ...(kind.finalAsphalt && { finalAsphalt: true }),
          ...(startDay > 0 && (separate ? { plannedDay: startDay } : { earliestDay: startDay })),
        }
      : undefined;
  const jobKey = job && JSON.stringify(job);

  // Before saving, ask the planner where the job lands and which jobs it pushes later (POST /jobs/preview).
  const [preview, setPreview] = useState<JobPreview>();
  const [previewError, setPreviewError] = useState<string>();
  useEffect(() => {
    setPreview(undefined);
    setPreviewError(undefined);
    if (!jobKey) return;
    let current = true;
    previewJob(JSON.parse(jobKey) as NewJob).then(
      (p) => current && setPreview(p),
      (err) => current && setPreviewError(err instanceof ApiError ? err.message : undefined),
    );
    return () => {
      current = false;
    };
  }, [jobKey, jobs]);
  // Days the planner starts the job after the date picked on the dial (none when the planner picks).
  const late = preview && startDay > 0 ? preview.startDay - startDay : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setSaving(true);
    setError(undefined);
    try {
      const plan = await createJob(job);
      setPlanData(plan);
      setType('');
      setDuration('');
      setCost('');
      setStartDay(0);
      setSeparate(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sunucuya ulaşılamadı. Backend çalışıyor mu?');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <span id="job-type" className="text-label-sm text-on-surface-variant">
          İş türü
        </span>
        <div role="radiogroup" aria-labelledby="job-type" className="grid grid-cols-2 gap-2">
          {jobKinds.map((k) => {
            const tone = toneClass[jobTone({ ...k, urgent: !!k.urgent })];
            return (
              <label
                key={k.type}
                className="pressable relative flex cursor-pointer flex-col gap-2 rounded border border-outline-variant bg-surface p-3 shadow-tile transition-colors has-[:checked]:border-accent has-[:checked]:bg-accent-tint has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
              >
                <input
                  type="radio"
                  name="job"
                  value={k.type}
                  checked={type === k.type}
                  disabled={!road}
                  onChange={() => setType(k.type)}
                  className="sr-only"
                />
                <span className={`flex h-8 w-8 items-center justify-center rounded-full ${tone.tint}`}>
                  <Icon name={k.icon} className="text-[18px]" fill />
                </span>
                <span className="text-label-lg leading-tight">{k.type}</span>
                <span className="text-label-sm text-on-surface-variant">
                  {k.urgent ? 'Acil · ' : ''}
                  {depthLabel[k.depth]}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-2">
          <span className="text-label-sm text-on-surface-variant">Kurum</span>
          <select className={field} value={agencyChoice} disabled={!road} onChange={(e) => setAgencyChoice(e.target.value)}>
            <option value="" disabled>
              Kurum seçin
            </option>
            {agencies.map((a) => (
              <option key={a.id} value={a.name}>
                {a.name}
              </option>
            ))}
            <option value={NEW_AGENCY}>Yeni kurum…</option>
          </select>
        </label>
        {agencyChoice === NEW_AGENCY && (
          <input
            className={field}
            aria-label="Yeni kurum adı"
            placeholder="Kurum adı"
            value={newAgency}
            disabled={!road}
            onChange={(e) => setNewAgency(e.target.value)}
          />
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-2">
          <span className="text-label-sm text-on-surface-variant">Süre (gün)</span>
          <input
            className={field}
            type="number"
            min={1}
            step={1}
            value={duration}
            disabled={!road}
            onChange={(e) => setDuration(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-label-sm text-on-surface-variant">Maliyet (TL)</span>
          <input
            className={field}
            type="number"
            min={0}
            value={cost}
            disabled={!road}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-label-sm text-on-surface-variant">Başlangıç</span>
        <div role="status" aria-label="Seçilen tarih" className="flex items-baseline justify-between gap-2 tabular-nums">
          <span className="text-title-md">
            {startDay === 0 ? 'Planlayıcı yerleştirir' : dayDate(startDate, startDay)}
          </span>
          {startDay > 0 && (
            <span className="text-body-sm text-on-surface-variant">
              {separate ? 'İleri tarihli, ayrı kazı' : 'En erken başlangıç'}
            </span>
          )}
        </div>
        <DayDial
          value={startDay}
          max={MAX_START_DAY}
          onChange={setStartDay}
          startDate={startDate}
          disabled={!road}
          label="Başlangıç tarihi"
        />
        <div className="flex justify-between text-label-sm text-on-surface-variant tabular-nums">
          <span>{startDay === 0 ? 'İlk plan' : `+${startDay} gün`}</span>
          <span>Sürükleyin veya kaydırın</span>
        </div>
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            checked={separate}
            disabled={!road || startDay === 0}
            onChange={(e) => setSeparate(e.target.checked)}
          />
          Ayrı kazı olarak planla (ileri tarihli)
        </label>
      </div>

      {preview && (
        <div
          role="status"
          aria-label="Plan önizlemesi"
          className={`flex flex-col gap-1 rounded border p-3 text-body-sm ${
            late > 0 || preview.shifted.length ? 'border-warning bg-warning-tint text-warning-text' : 'border-outline-variant'
          }`}
        >
          <p className="flex items-center gap-1">
            <Icon name={late > 0 ? 'schedule' : 'event_available'} className="text-[16px]" />
            {late > 0
              ? `Seçilen tarihten ${late} gün sonra başlayacak: ${dayDate(startDate, preview.startDay)}.`
              : `${dayDate(startDate, preview.startDay)} tarihinde başlayacak.`}
          </p>
          {preview.shifted.length > 0 && (
            <>
              <p>Bu iş şu işleri ileri kaydıracak:</p>
              <ul className="flex flex-col gap-1 tabular-nums">
                {preview.shifted.map((s) => (
                  <li key={s.jobId}>
                    {jobs.find((j) => j.id === s.jobId)?.type ?? s.jobId}: {shortDayDate(startDate, s.fromDay)} →{' '}
                    {shortDayDate(startDate, s.toDay)} (+{s.toDay - s.fromDay} gün)
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {(error ?? previewError) && (
        <p role="alert" className="text-body-sm text-danger">
          {error ?? previewError}
        </p>
      )}
      <Button type="submit" disabled={!canSave || saving} className="w-full disabled:opacity-40">
        İşi Kaydet
      </Button>
    </form>
  );
}

// Shown in the app's right rail, beside the content sheet: the street picked on the map, its jobs in the
// database and a form to define a new one.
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

        <JobForm key={road?.id} road={road} />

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
