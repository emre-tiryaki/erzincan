import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { initialData } from './initial-data.ts';
import { importRoadCatalog } from './road-catalog.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';

const schema = `
  CREATE TABLE streets (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL) STRICT;
  CREATE TABLE agencies (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL) STRICT;
  CREATE TABLE jobs (
    id TEXT PRIMARY KEY NOT NULL,
    street_id TEXT NOT NULL REFERENCES streets(id),
    agency_id TEXT NOT NULL REFERENCES agencies(id),
    type TEXT NOT NULL,
    depth TEXT NOT NULL CHECK (depth IN ('deep', 'shallow', 'surface')),
    depth_meters REAL CHECK (depth_meters >= 0),
    duration_days INTEGER NOT NULL CHECK (duration_days > 0),
    cost REAL NOT NULL CHECK (cost >= 0),
    urgent INTEGER NOT NULL CHECK (urgent IN (0, 1)),
    final_asphalt INTEGER CHECK (final_asphalt IN (0, 1)),
    planned_day INTEGER CHECK (planned_day >= 0),
    position INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE job_dependencies (
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    depends_on TEXT NOT NULL REFERENCES jobs(id),
    position INTEGER NOT NULL,
    PRIMARY KEY (job_id, depends_on),
    CHECK (job_id <> depends_on)
  ) STRICT;
  CREATE TABLE delays (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    days INTEGER NOT NULL CHECK (days BETWEEN 1 AND ${MAX_DELAY_DAYS})
  ) STRICT;
  CREATE TABLE plan_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    start_date TEXT NOT NULL,
    winter_start_day INTEGER NOT NULL CHECK (winter_start_day >= 0),
    winter_end_day INTEGER NOT NULL CHECK (winter_end_day > winter_start_day),
    suggested_job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
    suggested_days INTEGER NOT NULL CHECK (suggested_days BETWEEN 1 AND ${MAX_DELAY_DAYS})
  ) STRICT;
  CREATE TABLE street_scenarios (
    road_id TEXT PRIMARY KEY NOT NULL,
    started_days_ago INTEGER NOT NULL,
    delayed INTEGER NOT NULL CHECK (delayed IN (0, 1))
  ) STRICT;
`;

const streetPlanningMigration = `
  CREATE TABLE road_geometry (
    street_id TEXT PRIMARY KEY REFERENCES streets(id) ON DELETE CASCADE,
    highway TEXT NOT NULL,
    lines TEXT NOT NULL,
    search_name TEXT NOT NULL,
    south REAL NOT NULL, west REAL NOT NULL, north REAL NOT NULL, east REAL NOT NULL
  ) STRICT;
  ALTER TABLE delays RENAME TO legacy_delays;
  CREATE TABLE delays (
    job_id TEXT PRIMARY KEY NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    days INTEGER NOT NULL CHECK (days BETWEEN 1 AND ${MAX_DELAY_DAYS})
  ) STRICT;
  INSERT INTO delays SELECT job_id, days FROM legacy_delays;
  DROP TABLE legacy_delays;
  CREATE TABLE published_plans (
    street_id TEXT PRIMARY KEY REFERENCES streets(id) ON DELETE CASCADE,
    plan_json TEXT NOT NULL CHECK (json_valid(plan_json))
  ) STRICT;
  CREATE INDEX jobs_street_idx ON jobs(street_id, position);
`;

const depthSeed = `
  UPDATE jobs SET depth_meters = CASE id
    WHEN 'dogalgaz-ariza' THEN 0.8 WHEN 'icme-suyu' THEN 1.5 WHEN 'kanalizasyon' THEN 2.0
    WHEN 'elektrik' THEN 1.0 WHEN 'fiber' THEN 0.5 WHEN 'asfalt' THEN 0.1
    WHEN 'fiber-genisleme' THEN 0.5 ELSE depth_meters END;
`;

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  return db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, column) !== undefined;
}

export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    const version = Number(db.prepare('PRAGMA user_version').get()?.user_version);
    if (version === 0) {
      db.exec(schema);
      db.exec(initialData);
      db.exec(depthSeed);
    } else if (![1, 2, 3, 4, 5, 6].includes(Number(version))) {
      throw new Error(`Unsupported database schema version: ${version}`);
    }
    if (version !== 6) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS street_scenarios (
          road_id TEXT PRIMARY KEY NOT NULL,
          started_days_ago INTEGER NOT NULL,
          delayed INTEGER NOT NULL CHECK (delayed IN (0, 1))
        ) STRICT;
      `);
      if (version >= 1 && version <= 4 && !db.prepare('SELECT 1 FROM jobs LIMIT 1').get()) {
        db.exec(initialData.replaceAll('INSERT INTO', 'INSERT OR IGNORE INTO'));
        if (hasColumn(db, 'jobs', 'depth_meters')) db.exec(depthSeed);
      }
      if (!hasColumn(db, 'jobs', 'depth_meters')) {
        db.exec('ALTER TABLE jobs ADD COLUMN depth_meters REAL CHECK (depth_meters >= 0)');
        db.exec(depthSeed);
      }
      if (!hasColumn(db, 'road_geometry', 'street_id')) db.exec(streetPlanningMigration);
      if (!hasColumn(db, 'road_geometry', 'source_ids')) {
        db.exec("ALTER TABLE road_geometry ADD COLUMN source_ids TEXT NOT NULL DEFAULT '[]'");
        importRoadCatalog(db);
      }
      db.exec(`
        CREATE TABLE IF NOT EXISTS permit_areas (
          road_id TEXT PRIMARY KEY REFERENCES streets(id) ON DELETE CASCADE,
          polygon TEXT NOT NULL CHECK (json_valid(polygon))
        ) STRICT;
      `);
      if (version < 5)
        db.exec(`INSERT INTO permit_areas VALUES
        ('demo-sokak', '[[39.7454,39.491],[39.7454,39.5042],[39.747,39.5042],[39.747,39.491]]')
        ON CONFLICT (road_id) DO NOTHING`);
      if (!hasColumn(db, 'jobs', 'ready_day')) {
        db.exec('ALTER TABLE jobs ADD COLUMN ready_day INTEGER NOT NULL DEFAULT 0 CHECK (ready_day BETWEEN 0 AND 365)');
      }
      if (!hasColumn(db, 'plan_settings', 'excavation_cost')) {
        db.exec(`
          ALTER TABLE plan_settings ADD COLUMN excavation_cost REAL NOT NULL DEFAULT 50000 CHECK (excavation_cost >= 0);
          ALTER TABLE plan_settings ADD COLUMN delay_day_cost REAL NOT NULL DEFAULT 10000 CHECK (delay_day_cost >= 0);
          ALTER TABLE plan_settings ADD COLUMN reasphalt_cost REAL NOT NULL DEFAULT 25000 CHECK (reasphalt_cost >= 0);
        `);
      }
      db.prepare(
        `INSERT INTO plan_settings (id, start_date, winter_start_day, winter_end_day, suggested_days)
         VALUES (1, ?, 17, 107, 6) ON CONFLICT(id) DO NOTHING`,
      ).run(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()));
      db.exec('PRAGMA user_version = 6');
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    // Closing rolls back an unfinished schema or seed transaction.
    db.close();
    throw error;
  }
}
