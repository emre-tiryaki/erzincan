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
  const hasLegacyLines = db.prepare("SELECT 1 FROM pragma_table_info('streets') WHERE name = 'lines'").get();
  const legacy = hasLegacyLines
    ? (db.prepare('SELECT id, name, lines FROM streets ORDER BY id').all() as {
        id: string;
        name: string;
        lines: string;
      }[])
    : [];
  const normalize = (name: string) => name.trim().toLocaleLowerCase('tr');
  const unmatched = new Map(legacy.map((row) => [row.id, row]));

  function saveGeometry(id: string, road: SourceRoad) {
    const points = road.lines.flat();
    const lat = points.map(([value]) => value);
    const lng = points.map(([, value]) => value);
    street.run(id, road.name);
    geometry.run(
      id,
      road.highway,
      JSON.stringify(road.lines),
      normalize(road.name),
      Math.min(...lat),
      Math.min(...lng),
      Math.max(...lat),
      Math.max(...lng),
      JSON.stringify(road.sourceWayIds),
    );
  }

  for (const road of roads) {
    const previous = [...unmatched.values()].find((row) => normalize(row.name) === normalize(road.name));
    // Keep existing street IDs so previously assigned jobs retain their road geometry.
    const id = road.sourceWayIds.includes(92701405) ? 'demo-sokak' : (previous?.id ?? road.id);
    unmatched.delete(id);
    saveGeometry(id, road);
  }
  for (const { id, name, lines } of unmatched.values()) {
    const paths = (JSON.parse(lines) as Road['lines']).filter((line) => line.length > 1);
    if (paths.length) saveGeometry(id, { id, name, highway: 'road', lines: paths, sourceWayIds: [] });
  }
}
