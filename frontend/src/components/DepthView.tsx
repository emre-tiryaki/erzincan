import { useMemo, useState } from 'react';
import DeckGL from '@deck.gl/react';
import { MapView } from '@deck.gl/core';
import { BitmapLayer, PathLayer } from '@deck.gl/layers';
import { TileLayer } from '@deck.gl/geo-layers';
import type { Job } from '../api.ts';
import { roads, type Road } from '../data/roads.ts';
import { finishDate } from '../demo-date.ts';
import { usePlanData } from '../plan-data.tsx';

// Depths are a few meters; at street scale they would be invisible, so they are drawn this many times deeper.
export const DEPTH_SCALE = 150;
const RED: [number, number, number] = [255, 59, 48];
const GREEN: [number, number, number] = [52, 199, 89];
const BLUE: [number, number, number] = [0, 122, 255];
const GRAY: [number, number, number] = [142, 142, 147];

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

export interface StreetPath {
  road: Road;
  path: [number, number, number][];
  color: [number, number, number];
}

// Streets on the surface (z = 0), so a street can be picked in 3D as on the 2D map.
export const streetPaths = (roadId: string | null): StreetPath[] =>
  roads.flatMap((road) =>
    road.lines.map((line) => ({
      road,
      path: line.map(([lat, lng]) => [lng, lat, 0] as [number, number, number]),
      color: road.id === roadId ? BLUE : GRAY,
    })),
  );

const meters = (m = 0) => `${m.toLocaleString('tr-TR')} m`;

const view = new MapView({ repeat: true });

export function DepthView({
  items,
  roadId,
  onSelect,
}: {
  items: DepthItem[];
  roadId: string | null;
  onSelect: (id: string) => void;
}) {
  const { agencies, plan, startDate } = usePlanData();
  const [hovered, setHovered] = useState<Job | null>(null);
  // Centre on the assigned lines, or on all streets when nothing is assigned yet.
  const points = (items.length ? items.map((i) => i.road) : roads).flatMap((r) => r.lines.flat());
  const lat = points.reduce((s, p) => s + p[0], 0) / points.length;
  const lng = points.reduce((s, p) => s + p[1], 0) / points.length;
  const start = hovered && plan.jobs.find((s) => s.jobId === hovered.id);

  // Rebuilt only when the lines change: fresh layer data on every render resets deck's picking and drops the hover.
  const key = `${roadId}|` + items.map((i) => `${i.road.id}:${i.job.id}:${i.conflict}`).join();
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
      new PathLayer<StreetPath>({
        id: 'streets',
        data: streetPaths(roadId),
        getPath: (d) => d.path,
        getColor: (d) => d.color,
        getWidth: 5,
        widthUnits: 'pixels',
        capRounded: true,
        pickable: true,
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
          zoom: items.length ? 16 : 14.5,
          pitch: 65,
          bearing: -30,
        }}
        controller
        pickingRadius={8}
        layers={layers}
        getCursor={({ isHovering, isDragging }) => (isDragging ? 'grabbing' : isHovering ? 'pointer' : 'grab')}
        onHover={({ object }) => setHovered((object as Partial<DepthPath> | null)?.job ?? null)}
        onClick={({ object }) => {
          const road = (object as Partial<StreetPath> | null)?.road;
          if (road) onSelect(road.id);
        }}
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
          {start && <span className="text-body-sm">Başlangıç: {finishDate(startDate, start.startDay + 1)}</span>}
        </div>
      )}
      {items.length === 0 && (
        <p className="glass absolute top-20 left-4 z-[1000] max-w-xs rounded border border-outline-variant bg-surface/90 px-4 py-3 text-body-sm shadow-card backdrop-blur-md">
          Bir sokağa tıklayın, sağdaki panelden iş türünü seçip atayın. Atanan hatlar sokağın altında, derinliklerine
          göre görünür.
        </p>
      )}
      <div className="absolute right-4 bottom-8 left-4 z-[1000] flex justify-between gap-2 text-label-sm text-on-surface-variant">
        <span className="rounded bg-surface/80 px-2 py-1">
          Sürükle: kaydır · Ctrl + sürükle: döndür ve eğ · Tekerlek: yakınlaş
        </span>
        <span className="rounded bg-surface/80 px-2 py-1">Derinlikler {DEPTH_SCALE} kat abartılı</span>
      </div>
    </div>
  );
}
