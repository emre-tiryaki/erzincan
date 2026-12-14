import { randomUUID } from 'node:crypto';
import { buildInitialPlan } from '../../planner/src/planner.ts';
import {
  isValidDelayDays,
  MAX_DELAY_DAYS,
  type Agency,
  type Delay,
  type Job,
  type NewJob,
  type PermitArea,
  type Plan,
  type PlanData,
  type PlanningCosts,
  type Road,
  type Street,
  type StreetPlanSummary,
  type StreetScenario,
  type WinterBan,
} from '../../shared/types.ts';
import { openDatabase } from './database.ts';

interface JobRow extends Omit<Job, 'urgent' | 'finalAsphalt' | 'plannedDay' | 'dependsOn' | 'depthMeters'> {
  depthMeters: number | null;
  urgent: number;
  finalAsphalt: number | null;
  plannedDay: number | null;
}

interface SettingsRow {
  startDate: string;
  winterStartDay: number | null;
  winterEndDay: number | null;
  suggestedJobId: string | null;
  suggestedDays: number | null;
  excavationCost: number;
  delayDayCost: number;
  reasphaltCost: number;
}

export function createDemoStore(path = ':memory:') {
  const db = openDatabase(path);
  const selectJobs = db.prepare(`
    SELECT id, street_id AS streetId, agency_id AS agencyId, type, depth, depth_meters AS depthMeters,
           duration_days AS durationDays, cost, urgent,
           final_asphalt AS finalAsphalt, planned_day AS plannedDay, ready_day AS readyDay
    FROM jobs WHERE street_id = ? ORDER BY position, id
  `);
  const selectDependencies = db.prepare(`
    SELECT job_id AS jobId, depends_on AS dependsOn
    FROM job_dependencies JOIN jobs ON jobs.id = job_dependencies.job_id
    WHERE jobs.street_id = ? ORDER BY job_id, job_dependencies.position
  `);
  const selectSettings = db.prepare(`
    SELECT start_date AS startDate, winter_start_day AS winterStartDay, winter_end_day AS winterEndDay,
           suggested_job_id AS suggestedJobId, suggested_days AS suggestedDays,
           excavation_cost AS excavationCost, delay_day_cost AS delayDayCost, reasphalt_cost AS reasphaltCost
    FROM plan_settings WHERE id = 1
  `);
  const selectStreet = db.prepare('SELECT id, name FROM streets WHERE id = ?');
  const selectAgencies = db.prepare('SELECT id, name FROM agencies ORDER BY rowid');
  const selectScenarios = db.prepare(`
    SELECT road_id AS roadId, started_days_ago AS startedDaysAgo, delayed FROM street_scenarios ORDER BY road_id
  `);
  const selectDelays = db.prepare(`
    SELECT job_id AS jobId, days FROM delays JOIN jobs ON jobs.id = delays.job_id
    WHERE jobs.street_id = ? AND jobs.planned_day IS NULL ORDER BY delays.rowid DESC
  `);
  const jobStreet = db.prepare('SELECT street_id FROM jobs WHERE id = ?');
  const activeJobStreet = db.prepare('SELECT street_id FROM jobs WHERE id = ? AND planned_day IS NULL');
  const firstStreet = db.prepare('SELECT street_id FROM jobs ORDER BY planned_day IS NOT NULL, position, id LIMIT 1');
  const selectPublished = db.prepare('SELECT plan_json FROM published_plans WHERE street_id = ?');
  const clearPublished = db.prepare('DELETE FROM published_plans WHERE street_id = ?');

  function readState(
    streetId?: string,
    focusJobId?: string,
  ): PlanData & {
    activeDelay: Delay | null;
    delays: Delay[];
    winterBan?: WinterBan;
    costs: PlanningCosts;
    streetId: string;
  } {
    db.exec('BEGIN');
    try {
      const settings = selectSettings.get() as unknown as SettingsRow | undefined;
      if (!settings) throw new Error('Plan settings are missing');
      const scope =
        streetId ??
        (settings.suggestedJobId
          ? (jobStreet.get(settings.suggestedJobId)?.street_id as string | undefined)
          : undefined) ??
        (firstStreet.get()?.street_id as string | undefined) ??
        '';
      const winterBan =
        settings.winterStartDay !== null && settings.winterEndDay !== null
          ? { startDay: settings.winterStartDay, endDay: settings.winterEndDay }
          : undefined;
      const costs = {
        excavation: settings.excavationCost,
        delayDay: settings.delayDayCost,
        reasphalt: settings.reasphaltCost,
      };
      const dependencies = new Map<string, string[]>();
      for (const { jobId, dependsOn } of selectDependencies.all(scope) as { jobId: string; dependsOn: string }[]) {
        const list = dependencies.get(jobId);
        if (list) list.push(dependsOn);
        else dependencies.set(jobId, [dependsOn]);
      }
      const jobs: Job[] = [];
      const futureJobs: Job[] = [];
      for (const row of selectJobs.all(scope) as unknown as JobRow[]) {
        const { urgent, finalAsphalt, plannedDay, depthMeters, readyDay, ...fields } = row;
        const job: Job = { ...fields, urgent: urgent === 1 };
        if (readyDay) job.readyDay = readyDay;
        const dependsOn = dependencies.get(job.id);
        if (dependsOn) job.dependsOn = dependsOn;
        if (depthMeters !== null) job.depthMeters = depthMeters;
        if (finalAsphalt !== null) job.finalAsphalt = finalAsphalt === 1;
        if (plannedDay !== null) {
          job.plannedDay = plannedDay;
          futureJobs.push(job);
        } else {
          jobs.push(job);
        }
      }
      const suggestedJob = jobs.find((job) => job.id === settings.suggestedJobId);
      const delays = (selectDelays.all(scope) as unknown as Delay[]).map((delay) => ({ ...delay }));
      const delay = focusJobId ? delays.find((entry) => entry.jobId === focusJobId) : delays[0];
      const published = selectPublished.get(scope)?.plan_json as string | undefined;
      const street = selectStreet.get(scope) as unknown as Street | undefined;
      const state = {
        streetId: scope,
        jobs,
        futureJobs,
        streets: street ? [{ ...street }] : [],
        agencies: selectAgencies.all().map(({ id, name }) => ({ id, name }) as Agency),
        streetScenarios: selectScenarios.all().map(
          ({ roadId, startedDaysAgo, delayed }) =>
            ({
              roadId,
              startedDaysAgo,
              delayed: delayed === 1,
            }) as StreetScenario,
        ),
        startDate: settings.startDate,
        suggestedDelay:
          suggestedJob && settings.suggestedDays !== null
            ? { jobId: suggestedJob.id, days: settings.suggestedDays }
            : null,
        winterBan,
        costs,
        plan: buildInitialPlan(jobs, winterBan, costs),
        activeDelay: delay ?? null,
        delays,
        ...(published ? { publishedPlan: JSON.parse(published) as Plan } : {}),
      };
      db.exec('COMMIT');
      return state;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    getPlan(streetId?: string): PlanData {
      const { jobs, plan, streets, agencies, futureJobs, startDate, suggestedDelay, streetScenarios, publishedPlan } =
        readState(streetId);
      return {
        jobs,
        plan,
        streets,
        agencies,
        futureJobs,
        startDate,
        suggestedDelay,
        streetScenarios,
        ...(publishedPlan ? { publishedPlan } : {}),
      };
    },
    getState: readState,
    jobStreet(jobId: string): string | undefined {
      return jobStreet.get(jobId)?.street_id as string | undefined;
    },
    hasStreet(streetId: string) {
      return Boolean(selectStreet.get(streetId));
    },
    applyDelay({ jobId, days }: Delay) {
      if (!isValidDelayDays(days)) {
        throw new RangeError(`Delay days must be an integer from 1 to ${MAX_DELAY_DAYS}`);
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        const streetId = activeJobStreet.get(jobId)?.street_id as string | undefined;
        if (!streetId) throw new RangeError(`Unknown job: ${jobId}`);
        const existing = db.prepare('SELECT days FROM delays WHERE job_id = ?').get(jobId)?.days;
        db.prepare('DELETE FROM delays WHERE job_id = ?').run(jobId);
        db.prepare('INSERT INTO delays VALUES (?, ?)').run(jobId, days);
        if (existing !== days) clearPublished.run(streetId);
        db.exec('COMMIT');
        return streetId;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    reset(streetId?: string, jobId?: string) {
      const scope = streetId ?? readState().streetId;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(
          `
          DELETE FROM delays WHERE job_id IN (
            SELECT id FROM jobs WHERE street_id = ? AND (? IS NULL OR id = ?)
          )
        `,
        ).run(scope, jobId ?? null, jobId ?? null);
        clearPublished.run(scope);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    listPlans(): StreetPlanSummary[] {
      const rows = db
        .prepare(
          `
        SELECT s.id, s.name, count(j.id) AS jobCount, p.street_id IS NOT NULL AS published
        FROM streets s JOIN jobs j ON j.street_id = s.id
        LEFT JOIN published_plans p ON p.street_id = s.id
        GROUP BY s.id ORDER BY s.name, s.id
      `,
        )
        .all() as unknown as (Omit<StreetPlanSummary, 'published'> & { published: number })[];
      return rows.map(({ published, ...row }) => ({ ...row, published: Boolean(published) }));
    },
    listJobs(): Job[] {
      return this.listPlans().flatMap(({ id }) => {
        const { jobs, futureJobs } = readState(id);
        return [...jobs, ...futureJobs];
      });
    },
    listPermitAreas(): PermitArea[] {
      const rows = db.prepare('SELECT road_id AS roadId, polygon FROM permit_areas ORDER BY road_id').all() as {
        roadId: string;
        polygon: string;
      }[];
      return rows.map(({ roadId, polygon }) => ({ roadId, polygon: JSON.parse(polygon) as PermitArea['polygon'] }));
    },
    listRoads(search?: string, id?: string, bbox?: [number, number, number, number]): Road[] {
      const needle = search?.trim().toLocaleLowerCase('tr') ?? '';
      const [south, west, north, east] = bbox ?? [-90, -180, 90, 180];
      const rows = db
        .prepare(
          `
        SELECT s.id, s.name, g.highway, g.lines
        FROM road_geometry g JOIN streets s ON g.street_id = s.id
        WHERE (? IS NULL OR s.id = ?) AND instr(g.search_name, ?) > 0
          AND g.north >= ? AND g.east >= ? AND g.south <= ? AND g.west <= ?
        ORDER BY s.name, s.id LIMIT ?
      `,
        )
        .all(id ?? null, id ?? null, needle, south, west, north, east, bbox && !needle ? -1 : 100) as unknown as (Omit<
        Road,
        'lines'
      > & { lines: string })[];
      return rows.map(({ lines, ...row }) => ({ ...row, lines: JSON.parse(lines) as Road['lines'] }));
    },
    assignJob(jobId: string, streetId: string, startDay: number) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const current = jobStreet.get(jobId)?.street_id as string | undefined;
        if (!current || !selectStreet.get(streetId)) throw new RangeError('Unknown job or street');
        if (current !== streetId) {
          if (db.prepare('SELECT 1 FROM job_dependencies WHERE job_id = ? OR depends_on = ?').get(jobId, jobId)) {
            throw new RangeError('Move dependent jobs together by removing cross-street dependencies first');
          }
          if (
            db
              .prepare(
                `
            SELECT 1 FROM jobs j JOIN jobs existing ON existing.street_id = ?
            WHERE j.id = ? AND j.final_asphalt = 1 AND j.planned_day IS NULL
              AND existing.final_asphalt = 1 AND existing.planned_day IS NULL
          `,
              )
              .get(streetId, jobId)
          )
            throw new RangeError('This street already has a final asphalt job');
          clearPublished.run(current);
        }
        db.prepare('UPDATE jobs SET street_id = ?, ready_day = ? WHERE id = ?').run(streetId, startDay, jobId);
        clearPublished.run(streetId);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    createJob(input: NewJob) {
      const id = randomUUID();
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!selectStreet.get(input.streetId)) throw new RangeError(`Unknown street: ${input.streetId}`);
        let agencyId = input.agencyId;
        if (input.agencyName) {
          const name = input.agencyName.trim();
          const slug = name
            .toLocaleLowerCase('tr')
            .replaceAll('\u0131', 'i')
            .normalize('NFD')
            .replace(/\p{M}/gu, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
          agencyId = slug || randomUUID();
          db.prepare('INSERT INTO agencies (id, name) VALUES (?, ?) ON CONFLICT(id) DO NOTHING').run(agencyId, name);
        }
        if (!agencyId || !db.prepare('SELECT 1 FROM agencies WHERE id = ?').get(agencyId))
          throw new RangeError('Unknown agency');
        if (
          input.finalAsphalt &&
          input.plannedDay === undefined &&
          db
            .prepare('SELECT 1 FROM jobs WHERE street_id = ? AND final_asphalt = 1 AND planned_day IS NULL')
            .get(input.streetId)
        )
          throw new RangeError('This street already has a final asphalt job');
        db.prepare(
          `
          INSERT INTO jobs
            (id, street_id, agency_id, type, depth, depth_meters, duration_days, cost, urgent, ready_day, planned_day, final_asphalt, position)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT coalesce(max(position) + 1, 0) FROM jobs WHERE street_id = ?))
        `,
        ).run(
          id,
          input.streetId,
          agencyId,
          input.type,
          input.depth,
          input.depthMeters ?? null,
          input.durationDays,
          input.cost,
          Number(input.urgent ?? false),
          input.startDay ?? 0,
          input.plannedDay ?? null,
          input.finalAsphalt === undefined ? null : Number(input.finalAsphalt),
          input.streetId,
        );
        clearPublished.run(input.streetId);
        db.exec('COMMIT');
        return { id, streetId: input.streetId };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    publish(streetId: string, plan: Plan) {
      db.prepare(
        `
        INSERT INTO published_plans (street_id, plan_json) VALUES (?, ?)
        ON CONFLICT(street_id) DO UPDATE SET plan_json = excluded.plan_json
      `,
      ).run(streetId, JSON.stringify(plan));
    },
    close() {
      db.close();
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
