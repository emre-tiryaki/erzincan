import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  demoAgencies,
  demoDelay,
  demoFutureJobs,
  demoJobs,
  demoStartDate,
  demoStreets,
  demoStreetScenarios,
  demoWinterBan,
} from '../../shared/demo-data.ts';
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

function seed(db: DatabaseSync) {
  const street = db.prepare('INSERT INTO streets (id, name) VALUES (?, ?)');
  const agency = db.prepare('INSERT INTO agencies (id, name) VALUES (?, ?)');
  for (const { id, name } of demoStreets) street.run(id, name);
  for (const { id, name } of demoAgencies) agency.run(id, name);

  const jobs = [...demoJobs, ...demoFutureJobs];
  const insertJob = db.prepare(`
    INSERT INTO jobs
      (id, street_id, agency_id, type, depth, depth_meters, duration_days, cost, urgent, final_asphalt, planned_day, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      job.plannedDay ?? null,
      position,
    );
  }
  const dependency = db.prepare('INSERT INTO job_dependencies (job_id, depends_on, position) VALUES (?, ?, ?)');
  for (const { id, dependsOn } of jobs) {
    for (const [position, dependencyId] of (dependsOn ?? []).entries()) dependency.run(id, dependencyId, position);
  }

  db.prepare(
    `
    INSERT INTO plan_settings (id, start_date, winter_start_day, winter_end_day, suggested_job_id, suggested_days)
    VALUES (1, ?, ?, ?, ?, ?)
  `,
  ).run(demoStartDate, demoWinterBan.startDay, demoWinterBan.endDay, demoDelay.jobId, demoDelay.days);

  const scenario = db.prepare('INSERT INTO street_scenarios (road_id, started_days_ago, delayed) VALUES (?, ?, ?)');
  for (const { roadId, startedDaysAgo, delayed } of demoStreetScenarios) {
    scenario.run(roadId, startedDaysAgo, Number(delayed));
  }
}

// Version 2 adds line depths in meters (#67); older files get the demo depths by job id.
function addDepthMeters(db: DatabaseSync) {
  db.exec('ALTER TABLE jobs ADD COLUMN depth_meters REAL CHECK (depth_meters >= 0)');
  const update = db.prepare('UPDATE jobs SET depth_meters = ? WHERE id = ?');
  for (const job of [...demoJobs, ...demoFutureJobs]) update.run(job.depthMeters ?? null, job.id);
}

export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; BEGIN IMMEDIATE;');
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    if (version === 0) {
      db.exec(schema);
      seed(db);
      db.exec('PRAGMA user_version = 2');
    } else if (version === 1) {
      addDepthMeters(db);
      db.exec('PRAGMA user_version = 2');
    } else if (version !== 2) {
      throw new Error(`Unsupported database schema version: ${version}`);
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    // Closing rolls back an unfinished schema or seed transaction.
    db.close();
    throw error;
  }
}
