import { buildInitialPlan } from '../../planner/src/planner.ts';
import {
  isValidDelayDays,
  MAX_DELAY_DAYS,
  type Agency,
  type Delay,
  type Job,
  type JobPreview,
  type NewJob,
  type PlanData,
  type Street,
  type WinterBan,
} from '../../shared/types.ts';
import {
  demoAgencies,
  demoDelay,
  demoFutureJobs,
  demoJobs,
  demoStartDate,
  demoWinterBan,
} from '../../shared/test-data.ts';
import { insert, openDatabase, type DatabaseContent } from './database.ts';

interface JobRow extends Omit<
  Job,
  'urgent' | 'finalAsphalt' | 'earliestDay' | 'plannedDay' | 'dependsOn' | 'depthMeters'
> {
  depthMeters: number | null;
  earliestDay: number | null;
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
}

// Readable id from a display name: "İçme suyu hattı" -> "icme-suyu-hatti".
const slug = (text: string) =>
  text
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]!)
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'kayit';

export function createDemoStore(path = ':memory:', content?: DatabaseContent) {
  const db = openDatabase(path, content);
  const selectJobs = db.prepare(`
    SELECT id, street_id AS streetId, agency_id AS agencyId, type, depth, depth_meters AS depthMeters,
           duration_days AS durationDays, cost, urgent,
           final_asphalt AS finalAsphalt, earliest_day AS earliestDay, planned_day AS plannedDay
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
  const selectStreets = db.prepare('SELECT id, name, lines FROM streets ORDER BY rowid');
  const selectAgencies = db.prepare('SELECT id, name FROM agencies ORDER BY rowid');
  const selectDelay = db.prepare('SELECT job_id AS jobId, days FROM delays WHERE id = 1');
  const writeDelay = db.prepare(`
    INSERT INTO delays (id, job_id, days)
    SELECT 1, id, ? FROM jobs WHERE id = ? AND planned_day IS NULL
    ON CONFLICT (id) DO UPDATE SET job_id = excluded.job_id, days = excluded.days
  `);

  const hasStreet = db.prepare('SELECT 1 FROM streets WHERE id = ?');
  const hasAgency = db.prepare('SELECT 1 FROM agencies WHERE id = ?');
  const hasJob = db.prepare('SELECT 1 FROM jobs WHERE id = ?');
  const insertAgency = db.prepare('INSERT INTO agencies (id, name) VALUES (?, ?)');
  const insertJob = db.prepare(`
    INSERT INTO jobs
      (id, street_id, agency_id, type, depth, depth_meters, duration_days, cost, urgent, final_asphalt, earliest_day,
       planned_day, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM jobs))
  `);

  const countJobs = db.prepare('SELECT COUNT(*) AS n FROM jobs');
  const setDemoSettings = db.prepare(`
    UPDATE plan_settings
    SET start_date = ?, winter_start_day = ?, winter_end_day = ?, suggested_job_id = ?, suggested_days = ?
    WHERE id = 1
  `);

  // Jury demo: the demo jobs on one real street, with the demo start date, winter ban and suggested water delay. Only into a database without
  // jobs, so it never mixes with recorded work; returns false otherwise.
  function loadDemo(streetId: string): boolean {
    db.exec('BEGIN IMMEDIATE');
    try {
      if ((countJobs.get() as { n: number }).n > 0) {
        db.exec('ROLLBACK');
        return false;
      }
      const jobs = [...demoJobs, ...demoFutureJobs].map((job) => ({ ...job, streetId }));
      insert(db, { streets: [], agencies: demoAgencies, jobs });
      setDemoSettings.run(demoStartDate, demoWinterBan.startDay, demoWinterBan.endDay, demoDelay.jobId, demoDelay.days);
      db.exec('COMMIT');
      return true;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  // First free id: base, base-2, base-3, ...
  const freeId = (base: string, taken: { get: (id: string) => unknown }) => {
    let id = base;
    for (let n = 2; taken.get(id); n++) id = `${base}-${n}`;
    return id;
  };

  // Writes the job and plans it inside a transaction; keep: false rolls the write back (a dry run).
  function writeJob(job: NewJob, keep: boolean): { id: string; before: State; after: State } {
    if (!hasStreet.get(job.streetId)) throw new RangeError(`Unknown street: ${job.streetId}`);
    db.exec('BEGIN IMMEDIATE');
    try {
      const before = load();
      const name = job.agencyName.trim();
      const agencyId = slug(name);
      if (!hasAgency.get(agencyId)) insertAgency.run(agencyId, name);
      const id = freeId(slug(job.type), hasJob);
      insertJob.run(
        id,
        job.streetId,
        agencyId,
        job.type.trim(),
        job.depth,
        job.depthMeters ?? null,
        job.durationDays,
        job.cost,
        Number(job.urgent),
        job.finalAsphalt === undefined ? null : Number(job.finalAsphalt),
        job.earliestDay ?? null,
        job.plannedDay ?? null,
      );
      let after: State;
      try {
        after = load();
        // Option D can bring future jobs into the plan, so check them before committing.
        buildInitialPlan([...after.jobs, ...after.futureJobs], after.winterBan);
      } catch (error) {
        throw new RangeError(error instanceof Error ? error.message : 'Plan kurulamadı', { cause: error });
      }
      db.exec(keep ? 'COMMIT' : 'ROLLBACK');
      return { id, before, after };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const addJob = (job: NewJob): string => writeJob(job, true).id;

  // Where the job would land in the plan and which planned jobs it would push later, without saving it.
  function previewJob(job: NewJob): JobPreview {
    const { id, before, after } = writeJob(job, false);
    const at = (state: State, jobId: string) => state.plan.jobs.find((s) => s.jobId === jobId);
    const own = at(after, id);
    const startDay = own?.startDay ?? job.plannedDay!;
    const shifted = before.plan.jobs.flatMap(({ jobId, startDay: fromDay }) => {
      const toDay = at(after, jobId)!.startDay;
      return toDay === fromDay ? [] : [{ jobId, fromDay, toDay }];
    });
    return { startDay, endDay: startDay + job.durationDays, shifted };
  }

  type State = PlanData & { activeDelay: Delay | null; winterBan?: WinterBan };

  // Reads everything and builds the initial plan; call inside a transaction.
  function load(): State {
    {
      const settings = selectSettings.get() as unknown as SettingsRow | undefined;
      const winterBan =
        settings?.winterStartDay != null && settings.winterEndDay != null
          ? { startDay: settings.winterStartDay, endDay: settings.winterEndDay }
          : undefined;
      const dependencies = new Map<string, string[]>();
      for (const { jobId, dependsOn } of selectDependencies.all() as { jobId: string; dependsOn: string }[]) {
        const list = dependencies.get(jobId);
        if (list) list.push(dependsOn);
        else dependencies.set(jobId, [dependsOn]);
      }
      const jobs: Job[] = [];
      const futureJobs: Job[] = [];
      for (const row of selectJobs.all() as unknown as JobRow[]) {
        const { urgent, finalAsphalt, earliestDay, plannedDay, depthMeters, ...fields } = row;
        const job: Job = { ...fields, urgent: urgent === 1 };
        const dependsOn = dependencies.get(job.id);
        if (dependsOn) job.dependsOn = dependsOn;
        if (depthMeters !== null) job.depthMeters = depthMeters;
        if (finalAsphalt !== null) job.finalAsphalt = finalAsphalt === 1;
        if (earliestDay !== null) job.earliestDay = earliestDay;
        if (plannedDay !== null) {
          job.plannedDay = plannedDay;
          futureJobs.push(job);
        } else {
          jobs.push(job);
        }
      }
      const suggestedJob = jobs.find((job) => job.id === settings?.suggestedJobId);
      const delay = selectDelay.get() as Delay | undefined;
      const state = {
        jobs,
        futureJobs,
        streets: selectStreets
          .all()
          .map(({ id, name, lines }) => ({ id, name, lines: JSON.parse(lines as string) }) as Street),
        agencies: selectAgencies.all().map(({ id, name }) => ({ id, name }) as Agency),
        startDate: settings!.startDate,
        suggestedDelay:
          suggestedJob && settings?.suggestedDays ? { jobId: suggestedJob.id, days: settings.suggestedDays } : null,
        winterBan,
        plan: buildInitialPlan(jobs, winterBan),
        activeDelay: delay ? { ...delay } : null,
      };
      return state;
    }
  }

  function readState(): State {
    db.exec('BEGIN');
    try {
      const state = load();
      db.exec('COMMIT');
      return state;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    getPlan(): PlanData {
      const { jobs, plan, streets, agencies, futureJobs, startDate, suggestedDelay, winterBan } = readState();
      return { jobs, plan, streets, agencies, futureJobs, startDate, suggestedDelay, winterBan };
    },
    getState: readState,
    addJob,
    previewJob,
    loadDemo,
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
