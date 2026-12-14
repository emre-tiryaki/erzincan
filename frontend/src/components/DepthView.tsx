import { useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { MapView } from '@deck.gl/core';
import { BitmapLayer, PathLayer } from '@deck.gl/layers';
import { TileLayer } from '@deck.gl/geo-layers';
import type { Job, Road } from '../api.ts';
import { finishDate } from '../demo-date.ts';
import { usePlanData } from '../plan-data.tsx';

// Depths are a few meters; at street scale they would be invisible, so they are drawn this many times deeper.
export const DEPTH_SCALE = 150;
const RED: [number, number, number] = [255, 59, 48];
const GREEN: [number, number, number] = [52, 199, 89];

export interface DepthItem {
  road: Road;
  job: Job;
  conflict: boolean;
}

export interface DepthPath {
  job: Job;
  path: [number, number, number][];
  color: [number, number, number];
}

export const depthPaths = (items: DepthItem[]): DepthPath[] =>
  items.flatMap(({ road, job, conflict }) =>
    road.lines.map((line) => ({
      job,
      path: line.map(([lat, lng]) => [lng, lat, -(job.depthMeters ?? 0) * DEPTH_SCALE] as [number, number, number]),
      color: conflict ? RED : GREEN,
    })),
  );

const meters = (m = 0) => `${m.toLocaleString('tr-TR')} m`;

const view = new MapView({ repeat: true });

export function DepthView({ items }: { items: DepthItem[] }) {
  const { agencies, plan, startDate } = usePlanData();
  const [hovered, setHovered] = useState<Job | null>(null);
  const points = items.flatMap((i) => i.road.lines.flat());
  const [lat, lng] = points.length
    ? [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length]
    : [39.745, 39.491];
  const start = hovered && (plan.jobs.find((s) => s.jobId === hovered.id)?.startDay ?? hovered.readyDay);

  // Rebuilt only when the lines change: fresh layer data on every render resets deck's picking and drops the hover.
  const key = items.map((i) => `${i.road.id}:${i.job.id}:${i.conflict}`).join();
  const layers = useMemo(
    () => [
      new TileLayer({
        id: 'osm',
        data: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        maxZoom: 19,
        opacity: 0.45,
        renderSubLayers: (props) => {
          const [[west, south], [east, north]] = props.tile.boundingBox;
          return new BitmapLayer(props, {
            data: undefined,
            image: props.data,
            bounds: [west, south, east, north],
            parameters: { depthWriteEnabled: false },
          });
        },
      }),
      new PathLayer<DepthPath>({
        id: 'depth-lines',
        data: depthPaths(items),
        getPath: (d) => d.path,
        getColor: (d) => d.color,
        getWidth: 6,
        widthUnits: 'pixels',
        capRounded: true,
        pickable: true,
      }),
    ],
    [key],
  );

  return (
    <div className="absolute inset-0">
      <DeckGL
        views={view}
        initialViewState={{
          longitude: lng,
          latitude: lat,
          zoom: 16,
          pitch: 65,
          bearing: -30,
        }}
        controller
        pickingRadius={8}
        layers={layers}
        onHover={({ object }) => setHovered((object as DepthPath | null)?.job ?? null)}
      />
      {hovered && (
        <div
          role="status"
          aria-label="Hat detayı"
          className="glass absolute top-20 left-4 z-[1000] flex flex-col gap-1 rounded border border-outline-variant bg-surface/90 px-4 py-3 shadow-card backdrop-blur-md"
        >
          <span className="text-title-md">{hovered.type}</span>
          <span className="text-body-sm text-on-surface-variant">
            {agencies.find((a) => a.id === hovered.agencyId)?.name}
          </span>
          <span className="text-body-sm tabular-nums">Derinlik: {meters(hovered.depthMeters)}</span>
          {typeof start === 'number' && <span className="text-body-sm">Başlangıç: {finishDate(startDate, start + 1)}</span>}
        </div>
      )}
      <span className="absolute right-4 bottom-8 z-[1000] rounded bg-surface/80 px-2 py-1 text-label-sm text-on-surface-variant">
        Derinlikler {DEPTH_SCALE} kat abartılı · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>
      </span>
    </div>
  );
}
