import type { Breakpoint, Delay, DepthConflict, Job, Option, Plan, PlanningCosts, Rule, ScheduledJob, Violation, WinterBan } from '../../shared/types.ts';
import { isValidDelayDays, MAX_DELAY_DAYS } from '../../shared/types.ts';
import { DELAY_DAY_COST, EXCAVATION_COST, REASPHALT_COST } from './cost-parameters.ts';

const defaultCosts: PlanningCosts = { excavation: EXCAVATION_COST, delayDay: DELAY_DAY_COST, reasphalt: REASPHALT_COST };

type Ready = Record<string, number>; // işin başlayabileceği en erken gün

const rank = (j: Job) => (j.urgent ? 0 : j.finalAsphalt ? 4 : { deep: 1, shallow: 2, surface: 3 }[j.depth]);

// Acil olmayan iş yasak dönemine taşarsa dönem sonuna kayar. Acil işler muaf.
function fit(start: number, job: Job, ban?: WinterBan, winterShifts?: Set<string>) {
  if (ban && !job.urgent && start < ban.endDay && start + job.durationDays > ban.startDay) {
    winterShifts?.add(job.id);
    return ban.endDay;
  }
  return start;
}

// shortcut: tek ekip; işler ardışık yürür. Paralel ekip gerekirse burası değişir.
function inOrder(order: Job[], ready: Ready, ban?: WinterBan, winterShifts?: Set<string>): ScheduledJob[] {
  let t = 0;
  return order.map((j) => {
    const startDay = fit(Math.max(t, ready[j.id] ?? 0, j.readyDay ?? 0), j, ban, winterShifts);
    t = startDay + j.durationDays;
    return { jobId: j.id, startDay, endDay: t };
  });
}

// Her adımda kurallara uyan, hazır ve en öncelikli işi seçer. relaxDeepFirst: doğrulanmamış B istisnası.
function greedy(jobs: Job[], ready: Ready, relaxDeepFirst: boolean, ban?: WinterBan, winterShifts?: Set<string>): ScheduledJob[] {
  const done = new Set<string>();
  const out: ScheduledJob[] = [];
  let t = 0;
  while (out.length < jobs.length) {
    const left = jobs.filter((j) => !done.has(j.id));
    const eligible = left
      .filter((j) => j.urgent || !left.some((o) => o.urgent))
      .filter((j) => (j.dependsOn ?? []).every((d) => done.has(d)))
      .filter((j) => !j.finalAsphalt || !left.some((o) => o !== j && o.streetId === j.streetId))
      .filter((j) => relaxDeepFirst || j.urgent || j.depth !== 'shallow' || !left.some((o) => o.streetId === j.streetId && o.depth === 'deep'))
      .sort((a, b) => rank(a) - rank(b));
    if (!eligible.length) throw new Error('Plan kurulamadı: döngüsel ya da eksik bağımlılık');
    const job = eligible.find((j) => Math.max(ready[j.id] ?? 0, j.readyDay ?? 0) <= t);
    if (!job) {
      t = Math.min(...eligible.map((j) => Math.max(ready[j.id] ?? 0, j.readyDay ?? 0)));
      continue;
    }
    t = fit(t, job, ban, winterShifts);
    out.push({ jobId: job.id, startDay: t, endDay: t + job.durationDays });
    done.add(job.id);
    t += job.durationDays;
  }
  return out;
}

// shortcut: arada boş gün kalırsa sokağın geçici kapatıldığı ve yeniden kazıldığı varsayılır.
function toPlan(jobs: Job[], scheduled: ScheduledJob[], costs: PlanningCosts): Plan {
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
    cost: jobCost + excavationCount * costs.excavation + reopeningCount * costs.reasphalt,
  };
}

export function buildInitialPlan(jobs: Job[], ban?: WinterBan, costs = defaultCosts): Plan {
  return toPlan(jobs, greedy(jobs, {}, false, ban), costs);
}

export function checkRules(jobs: Job[], plan: Plan): Violation[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const at = new Map(plan.jobs.map((s) => [s.jobId, s]));
  const v: Violation[] = [];
  const add = (rule: Rule, jobId: string, message: string) => v.push({ rule, jobId, message });

  for (const s of plan.jobs) {
    const j = byId.get(s.jobId)!;
    if (j.urgent && plan.jobs.some((o) => !byId.get(o.jobId)!.urgent && o.startDay < s.startDay))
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

export function generateOptions(jobs: Job[], delay: Delay, ban?: WinterBan, future: Job[] = [], otherDelays: Delay[] = [], costs = defaultCosts): Option[] {
  if (!jobs.some((j) => j.id === delay.jobId)) throw new Error(`Bilinmeyen iş: ${delay.jobId}`);
  if (!isValidDelayDays(delay.days))
    throw new RangeError(`Gecikme günü pozitif tam sayı olmalı ve ${MAX_DELAY_DAYS} günü aşmamalı`);
  return optionsFor(jobs, delay, ban, future, otherDelays, costs);
}

const BREAKPOINT_LABELS = { absorbed: 'Plan esner', 'winter-ban': 'Kış yasağına girer, iş bahara kalır' };

// Kırılma noktaları: 0..maxDays gün gecikmede kurallara uyan en ucuz seçeneğin sonucu, ardışık aynı sonuçlar tek aralık.
export function findBreakpoints(
  jobs: Job[], jobId: string, ban?: WinterBan, maxDays = 60,
  future: Job[] = [], optionId?: Option['id'], otherDelays: Delay[] = [], costs = defaultCosts,
): Breakpoint[] {
  if (!jobs.some((j) => j.id === jobId)) throw new Error(`Bilinmeyen iş: ${jobId}`);
  const initial = buildInitialPlan(jobs, ban, costs);
  const bands: Breakpoint[] = [];
  for (let days = 0; days <= maxDays; days++) {
    const candidates = days || otherDelays.length ? optionsFor(jobs, { jobId, days }, ban, future, otherDelays, costs) : [];
    const best = optionId
      ? candidates.find((o) => o.id === optionId)
      : candidates.filter((o) => !o.violations.length).sort((a, b) => a.cost - b.cost)[0];
    const digs = best ? best.excavationCount - initial.excavationCount : 0;
    const kind: Breakpoint['kind'] =
      (days || otherDelays.length) && !best ? 'unavailable' :
      best?.winterBan ? 'winter-ban' : digs > 0 ? 'extra-digs' : best?.delayDays ? 'delayed' : 'absorbed';
    const extraDigs = kind === 'extra-digs' ? digs : 0;
    const last = bands.at(-1);
    if (last && last.kind === kind && last.extraDigs === extraDigs) last.toDays = days;
    else
      bands.push({
        fromDays: days,
        toDays: days,
        kind,
        extraDigs,
        label: kind === 'extra-digs' ? `+${extraDigs} kazı` :
          kind === 'delayed' ? 'Bitiş gecikir' : kind === 'unavailable' ? 'Seçenek üretilemedi' : BREAKPOINT_LABELS[kind],
      });
  }
  return bands;
}

// Gün sınırı denetlenmez: kırılma noktası taraması bildirilebilir gecikmenin ötesine bakar.
function optionsFor(jobs: Job[], delay: Delay, ban?: WinterBan, future: Job[] = [], otherDelays: Delay[] = [], costs = defaultCosts): Option[] {
  const byId = new Map([...jobs, ...future].map((j) => [j.id, j]));
  const delayed = jobs.find((j) => j.id === delay.jobId)!;

  const initial = buildInitialPlan(jobs, ban, costs);
  const readyDay = initial.jobs.find((s) => s.jobId === delay.jobId)!.startDay + delay.days;
  const ready: Ready = { [delay.jobId]: readyDay };
  for (const other of otherDelays) {
    const scheduled = initial.jobs.find((job) => job.jobId === other.jobId);
    if (scheduled && other.jobId !== delay.jobId) ready[other.jobId] = scheduled.startDay + other.days;
  }
  const initialOrder = initial.jobs.map((s) => byId.get(s.jobId)!);

  // Gecikmeli işin önüne alınan işler (ilk planda arkasındaydılar).
  const pulled = (plan: Plan) => {
    const before = (p: Plan) =>
      p.jobs
        .slice(
          0,
          p.jobs.findIndex((s) => s.jobId === delay.jobId),
        )
        .map((s) => s.jobId);
    const was = new Set(before(initial));
    return before(plan)
      .filter((id) => !was.has(id))
      .map((id) => byId.get(id)!.type)
      .join(', ');
  };

  const withDelayCost = (p: Plan) => p.cost + Math.max(0, p.finishDay - initial.finishDay) * costs.delayDay;
  const shifts = { A: new Set<string>(), B: new Set<string>(), C: new Set<string>(), D: new Set<string>() };
  const cPlan = toPlan(jobs, greedy(jobs, ready, false, ban, shifts.C), costs);
  // D: aynı sokaktaki ileri tarihli işler gecikme planına alınır, ayrı kazı yerine aynı hendek kullanılır.
  const near = future.filter((j) => j.streetId === delayed.streetId);
  const all = [...jobs, ...near];
  const dPlan = toPlan(all, greedy(all, ready, false, ban, shifts.D), costs);
  const savedDigs = cPlan.excavationCount + near.length - dPlan.excavationCount;

  const candidates: {
    id: Option['id'];
    title: string;
    plan: Plan;
    allowed: Rule[];
    why: (p: Plan) => string;
    jobs?: Job[];
  }[] = [
    {
      id: 'A',
      title: 'Bekle, sırayı koru',
      plan: toPlan(jobs, inOrder(initialOrder, ready, ban, shifts.A), costs),
      allowed: [],
      why: () =>
        `${delayed.type} hazır olana kadar (${readyDay}. gün) beklenir, iş sırası korunur. Kurallara uygundur.`,
    },
    {
      id: 'B',
      title: 'Doğrulanmamış B: sığ hatları öne al',
      plan: toPlan(jobs, greedy(jobs, ready, true, ban, shifts.B), costs),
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
  if (near.length && savedDigs > 0)
    candidates.push({
      id: 'D',
      title: 'İleri tarihli işi öne çek, aynı hendeği kullan',
      plan: dPlan,
      jobs: all,
      allowed: [],
      why: (p) => {
        // Karşılaştırma: C seçeneği + ileri tarihli işlerin her biri kendi kazısı ve yeniden asfaltıyla.
        const separately =
          withDelayCost(cPlan) + near.reduce((sum, j) => sum + j.cost + costs.excavation + costs.reasphalt, 0);
        const planned = near.map((j) => `${j.type} (${j.plannedDay ?? '?'}. gün planlı)`).join(', ');
        return (
          `${planned} öne çekilir, ${delayed.type} gecikmesiyle açılan hendekte yapılır: ` +
          `${savedDigs} kazı ve ${(separately - p.cost).toLocaleString('tr-TR')} TL tasarruf. Kurallara uygundur.`
        );
      },
    });

  const options: Option[] = [];
  for (const c of candidates) {
    const violations = checkRules(c.jobs ?? jobs, c.plan);
    if (violations.some((x) => !c.allowed.includes(x.rule))) continue; // ihlal eden seçenek elenir
    if (c.id === 'B' && !violations.length) continue; // istisna kullanılmıyorsa B, C ile aynıdır
    if (options.some((o) => JSON.stringify(o.plan.jobs) === JSON.stringify(c.plan.jobs))) continue;
    const delayDays = Math.max(0, c.plan.finishDay - initial.finishDay);
    const p: Plan = { ...c.plan, cost: withDelayCost(c.plan) };
    const extraDigs = p.excavationCount - initial.excavationCount;
    const banned = p.jobs.filter((job) => shifts[c.id].has(job.jobId));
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
  return options;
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
