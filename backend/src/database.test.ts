import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { demoDelay, demoFutureJobs, demoJobs } from '../../shared/demo-data.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';
import { buildApp } from './app.ts';

describe('file-backed demo database', () => {
  let directory: string;
  let path: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'erzincan-sqlite-'));
    path = join(directory, 'nested', 'demo.sqlite');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  async function withApp<T>(run: (app: ReturnType<typeof buildApp>) => Promise<T>): Promise<T> {
    const app = buildApp({ logger: false }, path);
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
      expect((await app.inject('/options')).json()).toEqual({ delay: null, options: [] });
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

  it('upgrades a version 1 database by adding the demo depths', async () => {
    await withApp(async (app) => {
      expect((await app.inject('/plan')).statusCode).toBe(200);
    });
    const db = new DatabaseSync(path);
    try {
      db.exec('ALTER TABLE jobs DROP COLUMN depth_meters; PRAGMA user_version = 1;');
    } finally {
      db.close();
    }
    await withApp(async (app) => {
      const saved = (await app.inject('/plan')).json();
      expect(saved.jobs).toEqual(demoJobs);
      expect(saved.futureJobs).toEqual(demoFutureJobs);
    });
    const reopened = new DatabaseSync(path);
    try {
      expect(reopened.prepare('PRAGMA user_version').get()).toEqual({ user_version: 2 });
    } finally {
      reopened.close();
    }
  });
});
