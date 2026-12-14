import type { Breakpoint, Delay, DepthConflict, ExcludedOption, Job, Option, Plan, Rule, ScheduledJob, Violation, WinterBan } from '../../shared/types.ts';
import { isValidDelayDays, MAX_DELAY_DAYS } from '../../shared/types.ts';
import { DELAY_DAY_COST, EXCAVATION_COST, REASPHALT_COST } from './cost-parameters.ts';

type Ready = Record<string, number>; // işin başlayabileceği en erken gün

// Start days the jobs were entered with: the planner never starts a job before its earliestDay.
const earliest = (jobs: Job[]): Ready =>
  Object.fromEntries(jobs.flatMap((j) => (j.earliestDay ? [[j.id, j.earliestDay]] : [])));

const rank = (j: Job) => (j.urgent ? 0 : j.finalAsphalt ? 4 : { deep: 1, shallow: 2, surface: 3 }[j.depth]);

// Acil olmayan iş yasak dönemine taşarsa dönem sonuna kayar. Acil işler muaf.
const fit = (start: number, j: Job, ban?: WinterBan) =>
  ban && !j.urgent && start < ban.endDay && start + j.durationDays > ban.startDay ? ban.endDay : start;

// Her sokağın kendi ekibi var: sokaklar paralel, bir sokağın işleri ardışık yürür.
const afterDeps = (j: Job, out: ScheduledJob[]) =>
  Math.max(0, ...(j.dependsOn ?? []).map((d) => out.find((s) => s.jobId === d)?.endDay ?? 0));

function inOrder(order: Job[], ready: Ready, ban?: WinterBan): ScheduledJob[] {
  const free = new Map<string, number>();
  const out: ScheduledJob[] = [];
  for (const j of order) {
    const startDay = fit(Math.max(free.get(j.streetId) ?? 0, ready[j.id] ?? 0, afterDeps(j, out)), j, ban);
    free.set(j.streetId, startDay + j.durationDays);
    out.push({ jobId: j.id, startDay, endDay: startDay + j.durationDays });
  }
  return out;
}

// Her adımda kurallara uyan, hazır ve en öncelikli işi seçer. relaxDeepFirst: doğrulanmamış B istisnası.
function greedy(jobs: Job[], ready: Ready, relaxDeepFirst: boolean, ban?: WinterBan): ScheduledJob[] {
  const done = new Set<string>();
  const out: ScheduledJob[] = [];
  const free = new Map<string, number>();
  const startOf = (j: Job) => Math.max(free.get(j.streetId) ?? 0, ready[j.id] ?? 0, afterDeps(j, out));
  while (out.length < jobs.length) {
    const left = jobs.filter((j) => !done.has(j.id));
    const depsDone = (j: Job) => (j.dependsOn ?? []).every((d) => done.has(d));
    // Acil olmayan iş, sokakta bekleyen bir acil iş hazır olduğunda hâlâ sürecekse başlatılmaz.
    const holdsUrgent = (j: Job) =>
      !j.urgent &&
      left.some((u) => u.urgent && u.streetId === j.streetId && depsDone(u) && (ready[u.id] ?? 0) < fit(startOf(j), j, ban) + j.durationDays);
    const eligible = left
      .filter(depsDone)
      .filter((j) => !holdsUrgent(j))
      .filter((j) => !j.finalAsphalt || !left.some((o) => o !== j && o.streetId === j.streetId))
      .filter((j) => relaxDeepFirst || j.urgent || j.depth !== 'shallow' || !left.some((o) => o.streetId === j.streetId && o.depth === 'deep'));
    if (!eligible.length) throw new Error('Plan kurulamadı: döngüsel ya da eksik bağımlılık');
    // En erken başlayabilen iş; aynı günde başlayabilenler arasında en öncelikli olan.
    const job = eligible.reduce((a, b) => (startOf(b) < startOf(a) || (startOf(b) === startOf(a) && rank(b) < rank(a)) ? b : a));
    const startDay = fit(startOf(job), job, ban);
    out.push({ jobId: job.id, startDay, endDay: startDay + job.durationDays });
    done.add(job.id);
    free.set(job.streetId, startDay + job.durationDays);
  }
  return out;
}

// shortcut: arada boş gün kalırsa sokağın geçici kapatıldığı ve yeniden kazıldığı varsayılır.
function toPlan(jobs: Job[], scheduled: ScheduledJob[]): Plan {
  const sorted = [...scheduled].sort((a, b) => a.startDay - b.startDay);
  const streetByJob = new Map(jobs.map((job) => [job.id, job.streetId]));
  const lastEndByStreet = new Map<string, number>();
  let excavationCount = 0;
  for (const job of sorted) {
    const streetId = streetByJob.get(job.jobId)!;
    const previousEnd = lastEndByStreet.get(streetId);
    if (previousEnd === undefined || job.startDay > previousEnd) excavationCount++;
    lastEndByStreet.set(streetId, job.endDay);
  }
  const reopeningCount = excavationCount - lastEndByStreet.size;
  const finishDay = Math.max(0, ...sorted.map((s) => s.endDay));
  const jobCost = jobs.reduce((sum, j) => sum + j.cost, 0);
  return {
    jobs: sorted,
    finishDay,
    excavationCount,
    cost: jobCost + excavationCount * EXCAVATION_COST + reopeningCount * REASPHALT_COST,
  };
}

export function buildInitialPlan(jobs: Job[], ban?: WinterBan): Plan {
  return toPlan(jobs, greedy(jobs, earliest(jobs), false, ban));
}

export function checkRules(jobs: Job[], plan: Plan): Violation[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const at = new Map(plan.jobs.map((s) => [s.jobId, s]));
  const v: Violation[] = [];
  const add = (rule: Rule, jobId: string, message: string) => v.push({ rule, jobId, message });

  for (const s of plan.jobs) {
    const j = byId.get(s.jobId)!;
    // Work that still holds the street once the urgent job could start postpones it; work finished by then does not.
    const postpones = (o: ScheduledJob) =>
      byId.get(o.jobId)!.streetId === j.streetId && o.endDay > (j.earliestDay ?? 0) && o.startDay < s.startDay;
    if (j.urgent && plan.jobs.some((o) => !byId.get(o.jobId)!.urgent && postpones(o)))
      add('urgent-first', j.id, `Acil iş (${j.type}) başka bir işin arkasına ertelenmiş.`);
    if (!j.urgent && j.depth === 'shallow')
      for (const o of plan.jobs)
        if (byId.get(o.jobId)!.streetId === j.streetId && byId.get(o.jobId)!.depth === 'deep' && o.startDay > s.startDay)
          add('deep-first', j.id, `Sığ hat (${j.type}), derin hattan (${byId.get(o.jobId)!.type}) önce yapılıyor.`);
    if (j.finalAsphalt && plan.jobs.some((o) => o !== s && byId.get(o.jobId)!.streetId === j.streetId && o.endDay > s.startDay))
      add('asphalt-last', j.id, 'Nihai asfalt son iş değil.');
    for (const d of j.dependsOn ?? [])
      if ((at.get(d)?.endDay ?? Infinity) > s.startDay)
        add('dependency', j.id, `${j.type}, bağlı olduğu iş (${d}) bitmeden başlıyor.`);
  }
  return v;
}

export function generateOptions(jobs: Job[], delay: Delay, ban?: WinterBan, future: Job[] = []): Option[] {
  return explainOptions(jobs, delay, ban, future).options;
}

// The options plus the candidates left out and why, so a single option can be explained.
export function explainOptions(
  jobs: Job[],
  delay: Delay,
  ban?: WinterBan,
  future: Job[] = [],
): { options: Option[]; excluded: ExcludedOption[] } {
  if (!jobs.some((j) => j.id === delay.jobId)) throw new Error(`Bilinmeyen iş: ${delay.jobId}`);
  if (!isValidDelayDays(delay.days))
    throw new RangeError(`Gecikme günü pozitif tam sayı olmalı ve ${MAX_DELAY_DAYS} günü aşmamalı`);
  return optionsFor(jobs, delay, ban, future);
}

// Extra delay days after which work ending on finishDay (exclusive) runs into the winter ban; null when past it or no ban.
export const daysToWinterBan = (finishDay: number, ban?: WinterBan): number | null =>
  ban && finishDay <= ban.startDay ? ban.startDay - finishDay + 1 : null;

function recommendedOption(options: Option[]): Option | undefined {
  return options.filter((option) => option.violations.length === 0).sort((a, b) => a.cost - b.cost)[0];
}

// Recommend the cheapest option that breaks no rule. Only a suggestion; AYKOME decides.
export const recommend = (options: Option[]): Option['id'] | undefined => recommendedOption(options)?.id;

const BREAKPOINT_LABELS = { absorbed: 'Plan esner', 'winter-ban': 'Kış yasağına girer, iş bahara kalır' };

// Kırılma noktaları: 0..maxDays gün gecikmede kurallara uyan en ucuz seçeneğin sonucu, ardışık aynı sonuçlar tek aralık.
export function findBreakpoints(jobs: Job[], jobId: string, ban?: WinterBan, maxDays = 60): Breakpoint[] {
  if (!jobs.some((j) => j.id === jobId)) throw new Error(`Bilinmeyen iş: ${jobId}`);
  const initial = buildInitialPlan(jobs, ban);
  const bands: Breakpoint[] = [];
  for (let days = 0; days <= maxDays; days++) {
    const best = days ? recommendedOption(optionsFor(jobs, { jobId, days }, ban).options) : undefined;
    const digs = best ? best.excavationCount - initial.excavationCount : 0;
    const kind: Breakpoint['kind'] = best?.winterBan ? 'winter-ban' : digs > 0 ? 'extra-digs' : 'absorbed';
    const extraDigs = kind === 'extra-digs' ? digs : 0;
    const last = bands.at(-1);
    if (last && last.kind === kind && last.extraDigs === extraDigs) last.toDays = days;
    else
      bands.push({
        fromDays: days,
        toDays: days,
        kind,
        extraDigs,
        label: kind === 'extra-digs' ? `+${extraDigs} kazı` : BREAKPOINT_LABELS[kind],
      });
  }
  return bands;
}

// Gün sınırı denetlenmez: kırılma noktası taraması bildirilebilir gecikmenin ötesine bakar.
function optionsFor(
  jobs: Job[],
  delay: Delay,
  ban?: WinterBan,
  future: Job[] = [],
): { options: Option[]; excluded: ExcludedOption[] } {
  const byId = new Map([...jobs, ...future].map((j) => [j.id, j]));
  const delayed = jobs.find((j) => j.id === delay.jobId)!;

  const initial = buildInitialPlan(jobs, ban);
  const readyDay = initial.jobs.find((s) => s.jobId === delay.jobId)!.startDay + delay.days;
  const ready: Ready = { ...earliest(jobs), [delay.jobId]: readyDay };
  const initialOrder = initial.jobs.map((s) => byId.get(s.jobId)!);

  // Gecikmeli işin sokağında önüne alınan işler (ilk planda arkasındaydılar).
  const pulled = (plan: Plan) => {
    const before = (p: Plan) => {
      const street = p.jobs.filter((s) => byId.get(s.jobId)!.streetId === delayed.streetId).map((s) => s.jobId);
      return street.slice(0, street.indexOf(delay.jobId));
    };
    const was = new Set(before(initial));
    return before(plan)
      .filter((id) => !was.has(id))
      .map((id) => byId.get(id)!.type)
      .join(', ');
  };

  const withDelayCost = (p: Plan) => p.cost + Math.max(0, p.finishDay - initial.finishDay) * DELAY_DAY_COST;
  const cPlan = toPlan(jobs, greedy(jobs, ready, false, ban));
  // D: aynı sokaktaki ileri tarihli işler gecikme planına alınır, ayrı kazı yerine aynı hendek kullanılır.
  const near = future.filter((j) => j.streetId === delayed.streetId);
  const all = [...jobs, ...near];
  const dPlan = toPlan(all, greedy(all, ready, false, ban));
  const savedDigs = cPlan.excavationCount + near.length - dPlan.excavationCount;

  const candidates: {
    id: Option['id'];
    title: string;
    plan: Plan;
    allowed: Rule[];
    why: (p: Plan) => string;
    jobs?: Job[];
    savings?: (p: Plan) => number;
  }[] = [
    {
      id: 'A',
      title: 'Bekle, sırayı koru',
      plan: toPlan(jobs, inOrder(initialOrder, ready, ban)),
      allowed: [],
      why: () =>
        `${delayed.type} hazır olana kadar (${readyDay}. gün) beklenir, iş sırası korunur. Kurallara uygundur.`,
    },
    {
      id: 'B',
      title: 'Doğrulanmamış B: sığ hatları öne al',
      plan: toPlan(jobs, greedy(jobs, ready, true, ban)),
      allowed: ['deep-first'],
      why: (p) =>
        `Bekleme süresinde şu işler ${delayed.type} işinden önce yapılır: ${pulled(p)}. ` +
        'Derin hat önce kuralına istisnadır: derin kazının yeni döşenen sığ hatlara zarar vermeyeceği sahada doğrulanmadan uygulanmamalıdır.',
    },
    {
      id: 'C',
      title: 'Kurallara uygun yeniden sırala',
      plan: cPlan,
      allowed: [],
      why: (p) => `Bekleme süresi kurallara uyan işlerle doldurulur: ${pulled(p)}. Kurallara uygundur.`,
    },
  ];
  const excluded: ExcludedOption[] = [];
  if (!near.length) excluded.push({ id: 'D', reason: `${delayed.type} işinin sokağında ileri tarihli iş yok.` });
  else if (savedDigs <= 0) excluded.push({ id: 'D', reason: 'İleri tarihli işi öne çekmek kazı sayısını azaltmıyor.' });
  else {
    // Karşılaştırma: C seçeneği + ileri tarihli işlerin her biri kendi kazısı ve yeniden asfaltıyla.
    const separately =
      withDelayCost(cPlan) + near.reduce((sum, j) => sum + j.cost + EXCAVATION_COST + REASPHALT_COST, 0);
    const savings = (p: Plan) => separately - p.cost;
    candidates.push({
      id: 'D',
      title: 'İleri tarihli işi öne çek, aynı hendeği kullan',
      plan: dPlan,
      jobs: all,
      allowed: [],
      savings,
      why: (p) => {
        const planned = near.map((j) => `${j.type} (${j.plannedDay ?? '?'}. gün planlı)`).join(', ');
        return (
          `${planned} öne çekilir, ${delayed.type} gecikmesiyle açılan hendekte yapılır: ` +
          `${savedDigs} kazı ve ${savings(p).toLocaleString('tr-TR')} TL tasarruf. Kurallara uygundur.`
        );
      },
    });
  }

  // Son karar günü: seçeneğin A'dan farklı başlayan ilk işinden bir gün öncesi (planın ilk gününden önce değil).
  const aStart = new Map(candidates[0].plan.jobs.map((s) => [s.jobId, s.startDay]));
  // A elendiğinde bir seçenek A ile aynı olabilir: o zaman alan gelmez.
  const decideBy = (p: Plan) => {
    const moved = p.jobs.filter((s) => aStart.get(s.jobId) !== s.startDay).map((s) => s.startDay);
    return moved.length ? { decideBy: Math.max(0, Math.min(...moved) - 1) } : {};
  };

  const options: Option[] = [];
  for (const c of candidates) {
    const violations = checkRules(c.jobs ?? jobs, c.plan);
    const broken = violations.find((x) => !c.allowed.includes(x.rule));
    const same = options.find((o) => JSON.stringify(o.plan.jobs) === JSON.stringify(c.plan.jobs));
    const reason = broken
      ? `Kurala aykırı: ${broken.message}` // ihlal eden seçenek elenir
      : c.id === 'B' && !violations.length
        ? 'Derin hat önce kuralına istisna gerekmiyor.' // istisna kullanılmıyorsa B, C ile aynıdır
        : same && `${same.id} ile aynı planı üretiyor.`;
    if (reason) {
      excluded.push({ id: c.id, reason });
      continue;
    }
    const delayDays = Math.max(0, c.plan.finishDay - initial.finishDay);
    const p: Plan = { ...c.plan, cost: withDelayCost(c.plan) };
    const extraDigs = p.excavationCount - initial.excavationCount;
    // Gecikme planı yasak dönemine taşıdıysa, yasak sonrasına kalan işler kış yasağına girmiştir.
    const banned =
      ban && initial.finishDay <= ban.startDay && p.finishDay > ban.startDay
        ? p.jobs.filter((s) => s.startDay >= ban.endDay)
        : [];
    options.push({
      id: c.id,
      title: c.title,
      plan: p,
      finishDay: p.finishDay,
      delayDays,
      excavationCount: p.excavationCount,
      cost: p.cost,
      violations,
      winterBan: banned.length > 0,
      ...(c.savings && { savings: c.savings(p) }),
      ...(c.id !== 'A' && decideBy(p)),
      rationale: [
        c.why(p),
        banned.length
          ? `${banned.map((s) => byId.get(s.jobId)!.type).join(', ')} kış yasağına girdi ve ${ban!.endDay}. güne kaydı; gerçek gecikme ${delayDays} gün.`
          : '',
        extraDigs > 0 ? `Geçici kapatma nedeniyle ${extraDigs} ek kazı ve yeniden asfaltlama gerekir.` : '',
        `Bitiş: ${p.finishDay}. gün (ilk plana göre +${delayDays} gün), ${p.excavationCount} kazı, tahmini maliyet ${p.cost.toLocaleString('tr-TR')} TL.`,
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  return { options, excluded: excluded.sort((a, b) => a.id.localeCompare(b.id)) };
}

export const DEPTH_CONFLICT_METERS = 0.3;

// Aynı sokakta, farklı kurumların derinlik farkı eşiğin altında kalan hat çiftleri. Bir kurum kendi hatlarını
// kendisi koordine eder. Asfalt ve derinliği bilinmeyen işler atlanır.
export function findDepthConflicts(jobs: Job[], threshold = DEPTH_CONFLICT_METERS): DepthConflict[] {
  const lines = jobs.filter((j) => j.depthMeters !== undefined && !j.finalAsphalt);
  const out: DepthConflict[] = [];
  lines.forEach((a, i) => {
    for (const b of lines.slice(i + 1)) {
      const gapMeters = Math.round(Math.abs(a.depthMeters! - b.depthMeters!) * 100) / 100;
      if (a.streetId === b.streetId && a.agencyId !== b.agencyId && gapMeters < threshold)
        out.push({ jobId: a.id, withJobId: b.id, streetId: a.streetId, gapMeters });
    }
  });
  return out;
}
