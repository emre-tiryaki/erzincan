import { buildInitialPlan } from '../../planner/src/planner.ts';
import {
  isValidDelayDays,
  MAX_DELAY_DAYS,
  type Agency,
  type Delay,
  type Job,
  type PlanData,
  type Street,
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
  winterStartDay: number;
  winterEndDay: number;
  suggestedJobId: string | null;
  suggestedDays: number;
}

export function createDemoStore(path = ':memory:') {
  const db = openDatabase(path);
  const selectJobs = db.prepare(`
    SELECT id, street_id AS streetId, agency_id AS agencyId, type, depth, depth_meters AS depthMeters,
           duration_days AS durationDays, cost, urgent,
           final_asphalt AS finalAsphalt, planned_day AS plannedDay
    FROM jobs ORDER BY position, id
  `);
  const selectDependencies = db.prepare(`
    SELECT job_id AS jobId, depends_on AS dependsOn
    FROM job_dependencies ORDER BY job_id, position
  `);
  const selectSettings = db.prepare(`
    SELECT start_date AS startDate, winter_start_day AS winterStartDay, winter_end_day AS winterEndDay,
           suggested_job_id AS suggestedJobId, suggested_days AS suggestedDays
    FROM plan_settings WHERE id = 1
  `);
  const selectStreets = db.prepare('SELECT id, name FROM streets ORDER BY rowid');
  const selectAgencies = db.prepare('SELECT id, name FROM agencies ORDER BY rowid');
  const selectScenarios = db.prepare(`
    SELECT road_id AS roadId, started_days_ago AS startedDaysAgo, delayed FROM street_scenarios ORDER BY road_id
  `);
  const selectDelay = db.prepare('SELECT job_id AS jobId, days FROM delays WHERE id = 1');
  const writeDelay = db.prepare(`
    INSERT INTO delays (id, job_id, days)
    SELECT 1, id, ? FROM jobs WHERE id = ? AND planned_day IS NULL
    ON CONFLICT (id) DO UPDATE SET job_id = excluded.job_id, days = excluded.days
  `);

  function readState(): PlanData & { activeDelay: Delay | null; winterBan: WinterBan } {
    db.exec('BEGIN');
    try {
      const settings = selectSettings.get() as unknown as SettingsRow | undefined;
      if (!settings) throw new Error('Plan settings are missing');
      const winterBan = { startDay: settings.winterStartDay, endDay: settings.winterEndDay };
      const dependencies = new Map<string, string[]>();
      for (const { jobId, dependsOn } of selectDependencies.all() as { jobId: string; dependsOn: string }[]) {
        const list = dependencies.get(jobId);
        if (list) list.push(dependsOn);
        else dependencies.set(jobId, [dependsOn]);
      }
      const jobs: Job[] = [];
      const futureJobs: Job[] = [];
      for (const row of selectJobs.all() as unknown as JobRow[]) {
        const { urgent, finalAsphalt, plannedDay, depthMeters, ...fields } = row;
        const job: Job = { ...fields, urgent: urgent === 1 };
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
      const delay = selectDelay.get() as Delay | undefined;
      const state = {
        jobs,
        futureJobs,
        streets: selectStreets.all().map(({ id, name }) => ({ id, name }) as Street),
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
        suggestedDelay: suggestedJob ? { jobId: suggestedJob.id, days: settings.suggestedDays } : null,
        winterBan,
        plan: buildInitialPlan(jobs, winterBan),
        activeDelay: delay ? { ...delay } : null,
      };
      db.exec('COMMIT');
      return state;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    getPlan(): PlanData {
      const { jobs, plan, streets, agencies, futureJobs, startDate, suggestedDelay, streetScenarios } = readState();
      return { jobs, plan, streets, agencies, futureJobs, startDate, suggestedDelay, streetScenarios };
    },
    getState: readState,
    applyDelay({ jobId, days }: Delay) {
      if (!isValidDelayDays(days)) {
        throw new RangeError(`Delay days must be an integer from 1 to ${MAX_DELAY_DAYS}`);
      }
      if (Number(writeDelay.run(days, jobId).changes) === 0) throw new RangeError(`Unknown job: ${jobId}`);
    },
    reset() {
      db.exec('DELETE FROM delays WHERE id = 1');
    },
    close() {
      db.close();
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
