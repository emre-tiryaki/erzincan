import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoData, demoDelay, demoFutureJobs, demoJobs, demoStreets } from '../../shared/test-data.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';
import { buildApp } from './app.ts';
import erzincanStreets from './erzincan-streets.json' with { type: 'json' };

describe('file-backed demo database', () => {
  let directory: string;
  let path: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'erzincan-sqlite-'));
    path = join(directory, 'nested', 'demo.sqlite');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  async function withApp<T>(run: (app: ReturnType<typeof buildApp>) => Promise<T>): Promise<T> {
    const app = buildApp({ logger: false }, path, demoData);
    try {
      return await run(app);
    } finally {
      await app.close();
    }
  }

  it('keeps the active delay and options after reopening the database, and persists reset', async () => {
    const original = await withApp(async (app) => {
      const initial = (await app.inject('/plan')).json();
      expect(initial.jobs).toEqual(demoJobs);
      expect(initial.futureJobs).toEqual(demoFutureJobs);
      const result = await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
      expect(result.statusCode).toBe(200);
      const options = (await app.inject('/options')).json();
      expect(options.options.map(({ id }: { id: string }) => id)).toEqual(['A', 'B', 'C', 'D']);
      return { initial, options };
    });

    await withApp(async (app) => {
      expect((await app.inject('/plan')).json()).toEqual(original.initial);
      expect((await app.inject('/options')).json()).toEqual(original.options);
      for (const payload of [
        { jobId: 'unknown', days: 1 },
        { jobId: demoFutureJobs[0].id, days: 1 },
        { ...demoDelay, days: MAX_DELAY_DAYS + 1 },
      ]) {
        expect((await app.inject({ method: 'POST', url: '/delay', payload })).statusCode).toBe(400);
      }
      expect((await app.inject('/options')).json()).toEqual(original.options);
      const reset = await app.inject({ method: 'POST', url: '/reset' });
      expect(reset.statusCode).toBe(200);
      expect(reset.json()).toEqual(original.initial);
    });

    await withApp(async (app) => {
      expect((await app.inject('/options')).json()).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });
    });
  });

  it('serves edited database records and never restores seed values on reopen', async () => {
    await withApp(async (app) => {
      expect((await app.inject('/plan')).statusCode).toBe(200);
    });
    const db = new DatabaseSync(path);
    try {
      db.prepare('INSERT INTO agencies (id, name) VALUES (?, ?)').run('new-agency', 'Yeni Çalışma Kurumu');
      db.prepare('UPDATE jobs SET agency_id = ? WHERE id = ?').run('new-agency', demoDelay.jobId);
      db.prepare('INSERT INTO job_dependencies VALUES (?, ?, ?)').run('icme-suyu', 'kanalizasyon', 0);
      db.prepare('UPDATE plan_settings SET start_date = ?, suggested_days = ? WHERE id = 1').run('2027-11-14', 5);
    } finally {
      db.close();
    }
    await withApp(async (app) => {
      const saved = (await app.inject('/plan')).json();
      expect(saved.agencies).toContainEqual({ id: 'new-agency', name: 'Yeni Çalışma Kurumu' });
      expect(saved.jobs.find(({ id }: { id: string }) => id === demoDelay.jobId)).toMatchObject({
        agencyId: 'new-agency',
        dependsOn: ['kanalizasyon'],
      });
      expect(saved.plan.jobs[1].jobId).toBe('kanalizasyon');
      expect(saved).toMatchObject({ startDate: '2027-11-14', suggestedDelay: { ...demoDelay, days: 5 } });
    });
  });

  it('starts with the real Erzincan streets and no jobs, agencies or other made-up records', async () => {
    const app = buildApp({ logger: false }, path);
    try {
      const plan = (await app.inject('/plan')).json();
      expect(plan).toMatchObject({ jobs: [], agencies: [], futureJobs: [], suggestedDelay: null });
      expect(plan.streets).toEqual(erzincanStreets);
      expect(plan.streets.length).toBeGreaterThan(5);
      for (const street of plan.streets) {
        expect(street.name).not.toBe('');
        expect(street.lines.every((line: unknown[]) => line.length >= 2)).toBe(true);
      }
      expect(plan.plan.jobs).toEqual([]);
      expect(plan.startDate).toBe(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()));
      expect((await app.inject('/options')).json()).toEqual({ delay: null, options: [], excluded: [], streetIds: [] });
      const delay = await app.inject({ method: 'POST', url: '/delay', payload: demoDelay });
      expect(delay.statusCode).toBe(400);
    } finally {
      await app.close();
    }
  });

  it('keeps the plan start date fixed when the database is reopened on a later day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-03-10T12:00:00Z'));
      const first = buildApp({ logger: false }, path);
      const startDate = (await first.inject('/plan')).json().startDate;
      await first.close();
      expect(startDate).toBe('2026-03-10');
      vi.setSystemTime(new Date('2026-03-15T12:00:00Z'));
      const second = buildApp({ logger: false }, path);
      expect((await second.inject('/plan')).json().startDate).toBe('2026-03-10');
      await second.close();
      // A version 3 file that lacks the row gets it on the next open.
      const db = new DatabaseSync(path);
      db.exec('DELETE FROM plan_settings');
      db.close();
      const third = buildApp({ logger: false }, path);
      expect((await third.inject('/plan')).json().startDate).toBe('2026-03-15');
      await third.close();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops an old version 1 file with the synthetic seed and recreates it with the real streets only', async () => {
    mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    db.exec(`
      CREATE TABLE streets (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE street_scenarios (road_id TEXT PRIMARY KEY);
      INSERT INTO streets VALUES ('demo-sokak', 'Renkli Çakıl Sokağı');
      PRAGMA user_version = 1;
    `);
    db.close();
    const app = buildApp({ logger: false }, path);
    try {
      const plan = (await app.inject('/plan')).json();
      expect(plan.streets).toEqual(erzincanStreets);
      expect(plan.jobs).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it('adds the real streets to a version 2 file created without them', async () => {
    await buildApp({ logger: false }, path).close();
    const db = new DatabaseSync(path);
    db.exec(`
      DELETE FROM streets;
      INSERT INTO streets VALUES ('kendi-sokak', 'Kendi Sokağım', '[]');
      ALTER TABLE jobs DROP COLUMN depth_meters;
      ALTER TABLE jobs DROP COLUMN earliest_day;
      PRAGMA user_version = 2;
    `);
    db.close();
    const app = buildApp({ logger: false }, path);
    try {
      const { streets } = (await app.inject('/plan')).json();
      expect(streets[0]).toEqual({ id: 'kendi-sokak', name: 'Kendi Sokağım', lines: [] });
      expect(streets.slice(1)).toEqual(erzincanStreets);
    } finally {
      await app.close();
    }
  });

  it("drops main's version 2 file, the synthetic seed with line depths, and starts empty", async () => {
    mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    db.exec(`
      CREATE TABLE streets (id TEXT PRIMARY KEY, name TEXT);
      CREATE TABLE jobs (id TEXT PRIMARY KEY, street_id TEXT, depth_meters REAL);
      INSERT INTO streets VALUES ('demo-sokak', 'Renkli Çakıl Sokağı');
      INSERT INTO jobs VALUES ('icme-suyu', 'demo-sokak', 1.5);
      PRAGMA user_version = 2;
    `);
    db.close();
    const app = buildApp({ logger: false }, path);
    try {
      const plan = (await app.inject('/plan')).json();
      expect(plan.streets).toEqual(erzincanStreets);
      expect(plan.jobs).toEqual([]);
    } finally {
      await app.close();
    }
  });

  it('adds the line depth column to a version 3 file and keeps its jobs', async () => {
    await withApp(async () => {});
    const db = new DatabaseSync(path);
    db.exec(
      'ALTER TABLE jobs DROP COLUMN depth_meters; ALTER TABLE jobs DROP COLUMN earliest_day; PRAGMA user_version = 3;',
    );
    db.close();
    await withApp(async (app) => {
      const jobs = (await app.inject('/plan')).json().jobs as { id: string; depthMeters?: number }[];
      expect(jobs.map((j) => j.id)).toEqual(demoJobs.map((j) => j.id));
      expect(jobs.every((j) => j.depthMeters === undefined)).toBe(true);
    });
    const reopened = new DatabaseSync(path);
    expect(reopened.prepare('PRAGMA user_version').get()).toEqual({ user_version: 5 });
    reopened.close();
  });

  it('adds the earliest start day column to a version 4 file and keeps its jobs', async () => {
    await withApp(async () => {});
    const db = new DatabaseSync(path);
    db.exec('ALTER TABLE jobs DROP COLUMN earliest_day; PRAGMA user_version = 4;');
    db.close();
    await withApp(async (app) => {
      const body = (await app.inject('/plan')).json();
      expect(body.jobs.map((j: { id: string }) => j.id)).toEqual(demoJobs.map((j) => j.id));
      const res = await app.inject({
        method: 'POST',
        url: '/jobs',
        payload: { ...demoJobs[4], id: undefined, agencyId: undefined, agencyName: 'Telekom', earliestDay: 30 },
      });
      expect(res.json().jobs.at(-1)).toMatchObject({ earliestDay: 30 });
    });
    const reopened = new DatabaseSync(path);
    expect(reopened.prepare('PRAGMA user_version').get()).toEqual({ user_version: 5 });
    reopened.close();
  });

  it('serves street geometry stored in the database', async () => {
    await withApp(async (app) => {
      expect((await app.inject('/plan')).json().streets).toEqual(demoStreets);
    });
  });
});
