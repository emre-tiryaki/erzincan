import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MAX_DELAY_DAYS, type Agency, type Delay, type Job, type Street, type WinterBan } from '../../shared/types.ts';
// Named roads in the Erzincan urban core, from © OpenStreetMap contributors (ODbL).
// https://api.openstreetmap.org/api/0.6/map.json?bbox=39.47,39.73,39.51,39.76
import erzincanStreets from './erzincan-streets.json' with { type: 'json' };

const VERSION = 5;

const schema = `
  CREATE TABLE streets (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    lines TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(lines))
  ) STRICT;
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
    earliest_day INTEGER CHECK (earliest_day >= 0),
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
    winter_start_day INTEGER CHECK (winter_start_day >= 0),
    winter_end_day INTEGER CHECK (winter_end_day > winter_start_day),
    suggested_job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
    suggested_days INTEGER CHECK (suggested_days BETWEEN 1 AND ${MAX_DELAY_DAYS})
  ) STRICT;
`;

// Version 1 files, and main's version 2 files (synthetic seed plus depth_meters), hold only the old synthetic
// seed; they are dropped and recreated empty.
const dropVersion1 = `
  DROP TABLE IF EXISTS delays;
  DROP TABLE IF EXISTS job_dependencies;
  DROP TABLE IF EXISTS street_scenarios;
  DROP TABLE IF EXISTS plan_settings;
  DROP TABLE IF EXISTS jobs;
  DROP TABLE IF EXISTS agencies;
  DROP TABLE IF EXISTS streets;
`;

// Records to put into a new database. The app passes none, so it starts with the real streets only;
// tests pass their fixtures.
export interface DatabaseContent {
  streets: Street[];
  agencies: Agency[];
  jobs: Job[];
  settings?: { startDate: string; winterBan?: WinterBan; suggestedDelay: Delay | null };
}

const realStreets: DatabaseContent = { streets: erzincanStreets as Street[], agencies: [], jobs: [] };

export function insert(db: DatabaseSync, { streets, agencies, jobs, settings }: DatabaseContent) {
  const street = db.prepare('INSERT OR IGNORE INTO streets (id, name, lines) VALUES (?, ?, ?)');
  const agency = db.prepare('INSERT OR IGNORE INTO agencies (id, name) VALUES (?, ?)');
  for (const { id, name, lines } of streets) street.run(id, name, JSON.stringify(lines));
  for (const { id, name } of agencies) agency.run(id, name);

  const insertJob = db.prepare(`
    INSERT INTO jobs
      (id, street_id, agency_id, type, depth, depth_meters, duration_days, cost, urgent, final_asphalt, earliest_day,
       planned_day, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const [position, job] of jobs.entries()) {
    insertJob.run(
      job.id,
      job.streetId,
      job.agencyId,
      job.type,
      job.depth,
      job.depthMeters ?? null,
      job.durationDays,
      job.cost,
      Number(job.urgent),
      job.finalAsphalt === undefined ? null : Number(job.finalAsphalt),
      job.earliestDay ?? null,
      job.plannedDay ?? null,
      position,
    );
  }
  const dependency = db.prepare('INSERT INTO job_dependencies (job_id, depends_on, position) VALUES (?, ?, ?)');
  for (const { id, dependsOn } of jobs) {
    for (const [position, dependencyId] of (dependsOn ?? []).entries()) dependency.run(id, dependencyId, position);
  }

  if (settings) {
    const { startDate, winterBan, suggestedDelay } = settings;
    db.prepare(
      `
      INSERT INTO plan_settings (id, start_date, winter_start_day, winter_end_day, suggested_job_id, suggested_days)
      VALUES (1, ?, ?, ?, ?, ?)
    `,
    ).run(
      startDate,
      winterBan?.startDay ?? null,
      winterBan?.endDay ?? null,
      suggestedDelay?.jobId ?? null,
      suggestedDelay?.days ?? null,
    );
  }
}

const hasColumn = (db: DatabaseSync, table: string, column: string) =>
  db.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).get(column) !== undefined;

export function openDatabase(path: string, content?: DatabaseContent): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    // Two different version 2 files exist: main's (#67) added jobs.depth_meters to the synthetic seed, this
    // branch's had real records but no streets. The depth column tells them apart.
    const syntheticV2 = version === 2 && hasColumn(db, 'jobs', 'depth_meters');
    if (version === 0 || version === 1 || syntheticV2) {
      if (version !== 0) db.exec(dropVersion1);
      db.exec(schema);
      insert(db, content ?? realStreets);
      db.exec(`PRAGMA user_version = ${VERSION}`);
    } else if (version === 2 || version === 3 || version === 4) {
      // Keep every existing record. Version 2 files were created without streets; add the real ones.
      // Versions 2 and 3 lack line depths (#67); all lack earliest start days.
      if (version !== 4) db.exec('ALTER TABLE jobs ADD COLUMN depth_meters REAL CHECK (depth_meters >= 0)');
      db.exec('ALTER TABLE jobs ADD COLUMN earliest_day INTEGER CHECK (earliest_day >= 0)');
      if (version === 2) insert(db, realStreets);
      db.exec(`PRAGMA user_version = ${VERSION}`);
    } else if (version !== VERSION) {
      throw new Error(`Unsupported database schema version: ${version}`);
    }
    // Pin the plan start so day offsets do not drift as the calendar moves on (also repairs version 3 files without the row).
    db.prepare('INSERT OR IGNORE INTO plan_settings (id, start_date) VALUES (1, ?)').run(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()),
    );
    db.exec('COMMIT');
    return db;
  } catch (error) {
    // Closing rolls back an unfinished schema or insert transaction.
    db.close();
    throw error;
  }
}
