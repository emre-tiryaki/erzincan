import { readFileSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import type { Road } from '../../shared/types.ts';

interface SourceRoad extends Road {
  sourceWayIds: number[];
}

export function importRoadCatalog(db: DatabaseSync) {
  const asset = new URL(
    import.meta.url.endsWith('.ts')
      ? '../../data-assets/erzincan-roads.json'
      : '../../../../data-assets/erzincan-roads.json',
    import.meta.url,
  );
  const { roads } = JSON.parse(readFileSync(asset, 'utf8')) as { roads: SourceRoad[] };
  const street = db.prepare(
    'INSERT INTO streets (id, name) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name',
  );
  const geometry = db.prepare(`
    INSERT INTO road_geometry (street_id, highway, lines, search_name, south, west, north, east, source_ids)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const road of roads) {
    // Preserve the existing work and delay references when giving the legacy street its real geometry.
    const id = road.sourceWayIds.includes(92701405) ? 'demo-sokak' : road.id;
    const points = road.lines.flat();
    const lat = points.map(([value]) => value);
    const lng = points.map(([, value]) => value);
    street.run(id, road.name);
    geometry.run(
      id,
      road.highway,
      JSON.stringify(road.lines),
      road.name.toLocaleLowerCase('tr'),
      Math.min(...lat),
      Math.min(...lng),
      Math.max(...lat),
      Math.max(...lng),
      JSON.stringify(road.sourceWayIds),
    );
  }
}
