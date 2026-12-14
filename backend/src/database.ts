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

export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    if (version === 0) {
      db.exec(schema);
      db.exec(initialData);
      db.exec('PRAGMA user_version = 1');
    } else if (version !== 1 && version !== 2 && version !== 3 && version !== 4) {
      throw new Error(`Unsupported database schema version: ${version}`);
    }
    if (version === 0 || version === 1) {
      db.exec(streetPlanningMigration);
    }
    if (version !== 3 && version !== 4) {
      db.exec("ALTER TABLE road_geometry ADD COLUMN source_ids TEXT NOT NULL DEFAULT '[]'");
      importRoadCatalog(db);
      db.exec('PRAGMA user_version = 3');
    }
    if (version !== 4) {
      db.exec(`
        CREATE TABLE permit_areas (
          road_id TEXT PRIMARY KEY REFERENCES streets(id) ON DELETE CASCADE,
          polygon TEXT NOT NULL CHECK (json_valid(polygon))
        ) STRICT;
        INSERT INTO permit_areas VALUES
          ('demo-sokak', '[[39.7454,39.491],[39.7454,39.5042],[39.747,39.5042],[39.747,39.491]]');
        PRAGMA user_version = 4;
      `);
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    // Closing rolls back an unfinished schema or seed transaction.
    db.close();
    throw error;
  }
}
