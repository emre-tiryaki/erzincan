import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialPlan, checkRules, daysToWinterBan, explainOptions, findBreakpoints, findDepthConflicts, generateOptions, recommend } from './planner.ts';
import { demoDelay, demoFutureJobs, demoJobs, demoWinterBan } from '../../shared/test-data.ts';
import type { Job } from '../../shared/types.ts';
import { MAX_DELAY_DAYS } from '../../shared/types.ts';

const order = (o: { jobs: { jobId: string }[] }) => o.jobs.map((s) => s.jobId);

test('ilk plan: acil önce, derin sığdan önce, asfalt en son, tek kazı', () => {
  const plan = buildInitialPlan(demoJobs);
  assert.deepEqual(order(plan), ['dogalgaz-ariza', 'icme-suyu', 'kanalizasyon', 'elektrik', 'fiber', 'asfalt']);
  assert.equal(plan.finishDay, 17);
  assert.equal(plan.cost, 950_000);
  assert.equal(plan.excavationCount, 1);
  assert.deepEqual(checkRules(demoJobs, plan), []);
});

test('ilk plan bağımlılığa uyar', () => {
  const jobs = demoJobs.map((j) => (j.id === 'icme-suyu' ? { ...j, dependsOn: ['kanalizasyon'] } : j));
  const plan = buildInitialPlan(jobs);
  assert.ok(order(plan).indexOf('kanalizasyon') < order(plan).indexOf('icme-suyu'));
  assert.deepEqual(checkRules(jobs, plan), []);
});

test('su işi gecikir: üç anlamlı seçenek ve gerekçeleri', () => {
  const options = generateOptions(demoJobs, demoDelay);
  assert.deepEqual(
    options.map((o) => o.id),
    ['A', 'B', 'C'],
  );

  const [a, b, c] = options;
  assert.deepEqual([a.finishDay, a.delayDays, a.excavationCount, a.cost], [23, 6, 2, 1_085_000]);
  assert.deepEqual([b.finishDay, b.delayDays, b.excavationCount, b.cost], [17, 0, 1, 950_000]);
  assert.deepEqual([c.finishDay, c.delayDays, c.excavationCount, c.cost], [19, 2, 2, 1_045_000]);

  for (const option of options) assert.equal(option.plan.cost, option.cost);

  assert.deepEqual(a.violations, []);
  assert.deepEqual(c.violations, []);
  assert.ok(b.violations.length > 0 && b.violations.every((v) => v.rule === 'deep-first'));
  assert.match(b.rationale, /doğrulanmadan/);
  for (const o of options) assert.ok(o.rationale.length > 0);
});

test('hiçbir seçenekte acil iş ertelenmez, asfalt hep en son', () => {
  for (const o of generateOptions(demoJobs, demoDelay)) {
    assert.equal(o.plan.jobs[0].jobId, 'dogalgaz-ariza');
    assert.equal(o.plan.jobs.at(-1)!.jobId, 'asfalt');
    assert.equal(o.plan.jobs.at(-1)!.endDay, o.finishDay);
  }
});

test('başka derin iş yoksa aynı plan tekrarlanmaz, en az 2 seçenek kalır', () => {
  const jobs = demoJobs.filter((j) => j.id !== 'kanalizasyon');
  const options = generateOptions(jobs, demoDelay);
  assert.deepEqual(
    options.map((o) => o.id),
    ['A', 'B'],
  );
});

test('gecikmeli işin önü doldurulamazsa yalnızca A kalır', () => {
  for (const jobId of ['dogalgaz-ariza', 'fiber', 'asfalt'])
    assert.deepEqual(
      generateOptions(demoJobs, { jobId, days: 3 }).map((o) => o.id),
      ['A'],
    );
});

test('kural ihlalleri yakalanır', () => {
  const jobs: Job[] = demoJobs.map((j) => (j.id === 'elektrik' ? { ...j, dependsOn: ['icme-suyu'] } : j));
  const bad = {
    jobs: [
      { jobId: 'asfalt', startDay: 0, endDay: 2 },
      { jobId: 'elektrik', startDay: 2, endDay: 5 },
      { jobId: 'dogalgaz-ariza', startDay: 5, endDay: 6 },
      { jobId: 'icme-suyu', startDay: 6, endDay: 11 },
    ],
    finishDay: 11,
    excavationCount: 1,
    cost: 0,
  };
  const rules = new Set(checkRules(jobs, bad).map((v) => v.rule));
  assert.deepEqual(rules, new Set(['urgent-first', 'deep-first', 'asphalt-last', 'dependency']));
});

test('hatalı girdi reddedilir', () => {
  assert.throws(() => generateOptions(demoJobs, { jobId: 'yok', days: 3 }), /Bilinmeyen iş/);
  assert.throws(() => generateOptions(demoJobs, { jobId: 'icme-suyu', days: 0 }), /pozitif/);
  assert.throws(() => generateOptions(demoJobs, { jobId: 'icme-suyu', days: 2.5 }), /tam sayı/);
  assert.throws(() => generateOptions(demoJobs, { ...demoDelay, days: MAX_DELAY_DAYS + 1 }), RangeError);
  assert.ok(generateOptions(demoJobs, { ...demoDelay, days: MAX_DELAY_DAYS }).length > 0);
});

test('farkli sokaklarin kazilari ve nihai asfaltlari ayri degerlendirilir', () => {
  const asphalt = demoJobs.find((job) => job.id === 'asfalt')!;
  const jobs = [...demoJobs, { ...asphalt, id: 'ikinci-asfalt', streetId: 'ikinci-sokak' }];
  const plan = buildInitialPlan(jobs);
  assert.equal(plan.excavationCount, 2);
  assert.equal(plan.cost, 1_150_000);
  assert.deepEqual(checkRules(jobs, plan), []);
});

test('kış yasağı: ilk plan yasaktan önce biter, değişmez', () => {
  assert.deepEqual(buildInitialPlan(demoJobs, demoWinterBan), buildInitialPlan(demoJobs));
});

test('kış yasağı: yasağa düşen iş bahara kayar, gerçek gecikme ve gerekçe döner', () => {
  const options = generateOptions(demoJobs, demoDelay, demoWinterBan);
  const pushed = options.filter((o) => o.winterBan);
  assert.ok(pushed.length > 0);
  for (const o of pushed) {
    assert.ok(o.delayDays >= 90, `${o.id}: ${o.delayDays}`);
    assert.match(o.rationale, /kış yasağına girdi/);
    for (const s of o.plan.jobs)
      assert.ok(s.endDay <= demoWinterBan.startDay || s.startDay >= demoWinterBan.endDay, `${s.jobId} yasakta`);
  }
  for (const o of options.filter((o) => !o.winterBan)) assert.doesNotMatch(o.rationale, /kış yasağı/);
});

// #91: ilk plan ile yasak arasında pay var; demo gecikmesinde kurallara uygun seçenekler yasaktan önce biter.
test('kış yasağı: demo gecikmesinde C ve D yasağa girmez, beklemek (A) bahara kalır', () => {
  assert.ok(buildInitialPlan(demoJobs, demoWinterBan).finishDay < demoWinterBan.startDay);
  const options = generateOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs);
  const by = (id: string) => options.find((o) => o.id === id)!;
  assert.deepEqual(
    options.map((o) => [o.id, o.winterBan]),
    [['A', true], ['B', false], ['C', false], ['D', false]],
  );
  assert.equal(by('C').finishDay, 19);
  assert.deepEqual(by('C').violations, []);
});

test('kış yasağı: acil iş kaymaz, nihai asfalt yine en son', () => {
  const ban = { startDay: 0, endDay: 50 };
  const plan = buildInitialPlan(demoJobs, ban);
  assert.deepEqual(plan.jobs[0], { jobId: 'dogalgaz-ariza', startDay: 0, endDay: 1 });
  assert.ok(plan.jobs.slice(1).every((s) => s.startDay >= 50));
  for (const o of generateOptions(demoJobs, demoDelay, ban)) {
    assert.equal(o.plan.jobs[0].jobId, 'dogalgaz-ariza');
    assert.equal(o.plan.jobs[0].startDay, 0);
    assert.equal(o.plan.jobs.at(-1)!.jobId, 'asfalt');
    assert.deepEqual(checkRules(demoJobs, o.plan).filter((v) => v.rule !== 'deep-first'), []);
  }
});

test('öne çekme: aynı sokaktaki ileri tarihli fiber, gecikmede aynı hendeğe alınır (D)', () => {
  const options = generateOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs);
  const c = options.find((o) => o.id === 'C')!;
  const d = options.find((o) => o.id === 'D')!;
  assert.ok(d, 'D seçeneği yok');
  // D olmadan ileri tarihli fiber ayrı bir kazıdır: C'nin kazıları + 1.
  assert.equal(d.excavationCount, c.excavationCount + demoFutureJobs.length - 1);
  assert.ok(d.plan.jobs.some((s) => s.jobId === demoFutureJobs[0].id));
  assert.deepEqual(d.violations, []);
  assert.equal(d.plan.jobs[0].jobId, 'dogalgaz-ariza');
  assert.equal(d.plan.jobs.at(-1)!.jobId, 'asfalt');
  assert.match(d.rationale, /1 kazı ve [\d.]+ TL tasarruf/);
  // Tasarruf ayrı alan olarak da gelir: C + ileri tarihli işin kendi kazısı ve yeniden asfaltı, eksi D.
  assert.equal(d.savings, 55_000);
  assert.match(d.rationale, /55\.000 TL tasarruf/);
  for (const o of options.filter((o) => o.id !== 'D')) assert.ok(!o.plan.jobs.some((s) => s.jobId === demoFutureJobs[0].id));
  for (const o of options.filter((o) => o.id !== 'D')) assert.equal(o.savings, undefined, o.id);
});

test('öne çekme: başka sokaktaki ileri tarihli iş öne çekilmez', () => {
  const future = demoFutureJobs.map((j) => ({ ...j, streetId: 'baska-sokak' }));
  assert.ok(!generateOptions(demoJobs, demoDelay, demoWinterBan, future).some((o) => o.id === 'D'));
  assert.ok(!generateOptions(demoJobs, demoDelay).some((o) => o.id === 'D'));
});

test('recommend keeps input order when eligible options have the same cost', () => {
  const [option] = generateOptions(demoJobs, demoDelay);
  const first = { ...option, id: 'C' as const, finishDay: 30 };
  const second = { ...option, id: 'A' as const, finishDay: 20 };

  assert.equal(recommend([first, second]), 'C');
  assert.equal(recommend([second, first]), 'A');
});

test('recommend returns no option when none are eligible', () => {
  const options = generateOptions(demoJobs, demoDelay, demoWinterBan);
  const violations = options.find((option) => option.violations.length > 0)!.violations;

  assert.equal(recommend([]), undefined);
  assert.equal(recommend(options.map((option) => ({ ...option, violations }))), undefined);
});

// Kırılma noktaları (#52): 0–60 gün gecikme taranır, sonucun değiştiği yerler aralık olarak döner.
const bandsOf = (bands: ReturnType<typeof findBreakpoints>) =>
  bands.map(({ fromDays, toDays, kind, extraDigs }) => ({ fromDays, toDays, kind, extraDigs }));

test('findBreakpoints: su işi demo yasağıyla 0–4 gün esner, 5–9 gün +1 kazı, 10–60 gün kış yasağına girer', () => {
  assert.deepEqual(bandsOf(findBreakpoints(demoJobs, 'icme-suyu', demoWinterBan)), [
    { fromDays: 0, toDays: 4, kind: 'absorbed', extraDigs: 0 },
    { fromDays: 5, toDays: 9, kind: 'extra-digs', extraDigs: 1 },
    { fromDays: 10, toDays: 60, kind: 'winter-ban', extraDigs: 0 },
  ]);
});

test('findBreakpoints: yasak yokken 5. günden itibaren +1 kazı', () => {
  const bands = findBreakpoints(demoJobs, 'icme-suyu');
  assert.deepEqual(bandsOf(bands), [
    { fromDays: 0, toDays: 4, kind: 'absorbed', extraDigs: 0 },
    { fromDays: 5, toDays: 60, kind: 'extra-digs', extraDigs: 1 },
  ]);
  assert.deepEqual(
    bands.map((b) => b.label),
    ['Plan esner', '+1 kazı'],
  );
});

test('findBreakpoints: aralıklar 0 ile maxDays arasını boşluksuz kapsar', () => {
  for (const job of demoJobs) {
    const bands = findBreakpoints(demoJobs, job.id, demoWinterBan, 30);
    assert.equal(bands[0].fromDays, 0);
    assert.equal(bands.at(-1)!.toDays, 30);
    for (let i = 1; i < bands.length; i++) assert.equal(bands[i].fromDays, bands[i - 1].toDays + 1);
  }
});

test('findBreakpoints: kış yasağı aralığının etiketi işin bahara kaldığını söyler', () => {
  const ban = findBreakpoints(demoJobs, 'icme-suyu', demoWinterBan).at(-1)!;
  assert.equal(ban.label, 'Kış yasağına girer, iş bahara kalır');
});

test('findBreakpoints: bilinmeyen iş hata fırlatır', () => {
  assert.throws(() => findBreakpoints(demoJobs, 'yok', demoWinterBan), /Bilinmeyen iş: yok/);
});

// Derinlik çakışması (#67): aynı sokakta derinlik farkı 0.3 m'den az olan hatlar.
const line = (id: string, depthMeters: number | undefined, streetId = 's', extra: Partial<Job> = {}): Job => ({
  id, streetId, agencyId: id, type: id, depth: 'shallow', durationDays: 1, cost: 0, urgent: false, depthMeters, ...extra,
});

test('findDepthConflicts: 0.2 m fark çakışmadır', () => {
  assert.deepEqual(findDepthConflicts([line('gaz', 0.8), line('elektrik', 1.0)]), [
    { jobId: 'gaz', withJobId: 'elektrik', streetId: 's', gapMeters: 0.2 },
  ]);
});

test('findDepthConflicts: 0.3 m ve üstü fark çakışma değildir', () => {
  assert.deepEqual(findDepthConflicts([line('fiber', 0.5), line('gaz', 0.8), line('su', 1.5)]), []);
});

test('findDepthConflicts: aynı kurumun hatları birbiriyle çakışma sayılmaz', () => {
  assert.deepEqual(findDepthConflicts([line('fiber', 0.5, 's', { agencyId: 't' }), line('fiber-2', 0.5, 's', { agencyId: 't' })]), []);
});

test('demo verisi: ileri tarihli fiber genişletmesi kendi fiberiyle çakışmaz', () => {
  assert.deepEqual(
    findDepthConflicts([...demoJobs, ...demoFutureJobs]).map((c) => [c.jobId, c.withJobId]),
    [['dogalgaz-ariza', 'elektrik']],
  );
});

test('findDepthConflicts: farklı sokaklardaki hatlar çakışmaz', () => {
  assert.deepEqual(findDepthConflicts([line('gaz', 0.8, 'x'), line('elektrik', 1.0, 'y')]), []);
});

test('findDepthConflicts: nihai asfalt ve derinliği olmayan işler atlanır', () => {
  const jobs = [line('asfalt', 0.1, 's', { finalAsphalt: true }), line('fiber', 0.2), line('bilinmeyen', undefined)];
  assert.deepEqual(findDepthConflicts(jobs), []);
});

test('demo verisi: doğalgaz ve elektrik çakışır, diğer hatlar çakışmaz', () => {
  assert.deepEqual(
    findDepthConflicts(demoJobs).map((c) => [c.jobId, c.withJobId]),
    [['dogalgaz-ariza', 'elektrik']],
  );
});

const withEarliest = (days: Record<string, number>): Job[] =>
  demoJobs.map((j) => (j.id in days ? { ...j, earliestDay: days[j.id] } : j));
const startOf = (p: { jobs: { jobId: string; startDay: number }[] }, id: string) =>
  p.jobs.find((s) => s.jobId === id)!.startDay;

test('earliest day: a job never starts before it, in the initial plan and in every option', () => {
  const jobs = withEarliest({ fiber: 20 });
  const plan = buildInitialPlan(jobs);
  assert.equal(startOf(plan, 'fiber'), 20);
  assert.deepEqual(checkRules(jobs, plan), []);
  const options = generateOptions(jobs, demoDelay);
  assert.ok(options.length > 0);
  for (const o of options) assert.ok(startOf(o.plan, 'fiber') >= 20, o.id);
});

test('earliest day: an urgent job still goes ahead of waiting work once it can start', () => {
  const jobs = withEarliest({ 'dogalgaz-ariza': 5, fiber: 5 });
  const plan = buildInitialPlan(jobs);
  assert.equal(startOf(plan, 'dogalgaz-ariza'), 5);
  assert.ok(startOf(plan, 'dogalgaz-ariza') < startOf(plan, 'kanalizasyon'));
  assert.deepEqual(checkRules(jobs, plan), []);
});

test('earliest day: final asphalt stays last even when it could start earlier', () => {
  const jobs = withEarliest({ asfalt: 0, fiber: 30 });
  const plan = buildInitialPlan(jobs);
  assert.deepEqual(order(plan).at(-1), 'asfalt');
  assert.equal(startOf(plan, 'asfalt'), 32);
  assert.deepEqual(checkRules(jobs, plan), []);
});

// Two streets, each worked by its own crew: street A has two deep lines and final asphalt, street B an urgent
// repair and a shallow line.
const twoStreets: Job[] = [
  { ...demoJobs.find((j) => j.id === 'icme-suyu')!, id: 'su', streetId: 'a', durationDays: 3, earliestDay: undefined },
  { ...demoJobs.find((j) => j.id === 'kanalizasyon')!, id: 'kanal', streetId: 'a', durationDays: 5 },
  { ...demoJobs.find((j) => j.id === 'asfalt')!, id: 'asfalt-a', streetId: 'a', durationDays: 1 },
  { ...demoJobs.find((j) => j.id === 'dogalgaz-ariza')!, id: 'dogalgaz', streetId: 'b', durationDays: 4 },
  { ...demoJobs.find((j) => j.id === 'fiber')!, id: 'fiber-b', streetId: 'b', durationDays: 2 },
];
const streetJobs = (p: { jobs: { jobId: string }[] }, street: string) =>
  p.jobs.filter((s) => twoStreets.find((j) => j.id === s.jobId)!.streetId === street);

test('per street: streets are scheduled side by side, not one after another', () => {
  const plan = buildInitialPlan(twoStreets);
  assert.equal(startOf(plan, 'su'), 0);
  assert.equal(startOf(plan, 'dogalgaz'), 0);
  assert.equal(plan.finishDay, 9);
  assert.deepEqual(checkRules(twoStreets, plan), []);
});

test('per street: a delay never shifts the jobs of another street', () => {
  const initial = buildInitialPlan(twoStreets);
  for (const [delay, other] of [
    [{ jobId: 'su', days: 5 }, 'b'],
    [{ jobId: 'dogalgaz', days: 3 }, 'a'],
  ] as const) {
    const options = generateOptions(twoStreets, delay);
    assert.ok(options.length > 0, delay.jobId);
    for (const o of options) assert.deepEqual(streetJobs(o.plan, other), streetJobs(initial, other), `${delay.jobId} ${o.id}`);
  }
});

test('per street: C moves the delayed job behind the work that fills its wait on the same street', () => {
  const c = generateOptions(twoStreets, { jobId: 'su', days: 5 }).find((o) => o.id === 'C')!;
  assert.deepEqual(order({ jobs: streetJobs(c.plan, 'a') }), ['kanal', 'su', 'asfalt-a']);
  assert.equal(c.delayDays, 0);
  assert.deepEqual(c.violations, []);
});

test('per street: the rationale lists only same-street jobs as pulled ahead of the delayed job', () => {
  const jobs = [twoStreets[0], { ...twoStreets[1], id: 'b-derin', streetId: 'b', type: 'B derin' }, twoStreets[1]];
  const c = generateOptions(jobs, { jobId: 'su', days: 5 }).find((o) => o.id === 'C')!;
  assert.match(c.rationale, /doldurulur: Kanalizasyon hattı\./);
});

test('urgent-first: work on another street does not postpone the urgent job', () => {
  const urgent = demoJobs.find((j) => j.urgent)!;
  const other: Job = { ...demoJobs.find((j) => j.id === 'icme-suyu')!, id: 'baska-sokak-su', streetId: 'baska-sokak' };
  const same: Job = { ...other, id: 'ayni-sokak-su', streetId: urgent.streetId };
  const plan = (first: Job) => ({
    jobs: [
      { jobId: first.id, startDay: 0, endDay: first.durationDays },
      { jobId: urgent.id, startDay: first.durationDays, endDay: first.durationDays + urgent.durationDays },
    ],
    finishDay: 0,
    excavationCount: 0,
    cost: 0,
  });
  assert.deepEqual(checkRules([urgent, other], plan(other)), []);
  assert.deepEqual(
    checkRules([urgent, same], plan(same)).map((v) => v.rule),
    ['urgent-first'],
  );
});

// #89: an urgent job that becomes ready while the street is busy must not wait behind that work.
const deepLong = line('derin', 2, 's', { depth: 'deep', durationDays: 5 });
const urgentLater = line('ariza', 0.8, 's', { urgent: true, earliestDay: 2 });

test('urgent-first: work is not started if it would still hold the street when an urgent job becomes ready', () => {
  const jobs = [deepLong, urgentLater];
  const plan = buildInitialPlan(jobs);
  assert.equal(startOf(plan, 'ariza'), 2);
  assert.deepEqual(checkRules(jobs, plan), []);
});

test('urgent-first: work started before the urgent job is ready but still running then postpones it', () => {
  const plan = {
    jobs: [
      { jobId: 'derin', startDay: 0, endDay: 5 },
      { jobId: 'ariza', startDay: 5, endDay: 6 },
    ],
    finishDay: 6,
    excavationCount: 1,
    cost: 0,
  };
  assert.deepEqual(
    checkRules([deepLong, urgentLater], plan).map((v) => [v.rule, v.jobId]),
    [['urgent-first', 'ariza']],
  );
});

test('urgent-first: work pushed past the winter ban does not hold the street for an urgent repair inside the ban', () => {
  const { startDay } = demoWinterBan;
  const jobs = [
    line('fiber', 0.5, 's', { durationDays: 2, earliestDay: startDay - 1 }),
    line('ariza', 0.8, 's', { urgent: true, earliestDay: startDay + 3 }),
  ];
  const plan = buildInitialPlan(jobs, demoWinterBan);
  assert.equal(startOf(plan, 'ariza'), startDay + 3);
  assert.equal(startOf(plan, 'fiber'), demoWinterBan.endDay);
  assert.deepEqual(checkRules(jobs, plan), []);
});

test('explainOptions: every candidate left out has a reason', () => {
  const { options, excluded } = explainOptions(demoJobs, { jobId: 'fiber', days: 3 });
  assert.deepEqual(
    options.map((o) => o.id),
    ['A'],
  );
  assert.deepEqual(
    excluded.map((e) => e.id),
    ['B', 'C', 'D'],
  );
  for (const e of excluded) assert.match(e.reason, /\S/);
  assert.match(excluded.find((e) => e.id === 'D')!.reason, /ileri tarihli iş yok/);
  assert.deepEqual(generateOptions(demoJobs, { jobId: 'fiber', days: 3 }), options);
});

// #108: son karar günü, seçeneğin A'dan farklı başlayan ilk işinden bir gün öncesi.
test('decideBy: the day before the first job that starts differently from A; A has none', () => {
  const options = generateOptions(demoJobs, { jobId: 'elektrik', days: 3 }, demoWinterBan, demoFutureJobs);
  const by = (id: string) => options.find((o) => o.id === id)!;
  assert.equal(by('A').decideBy, undefined);
  assert.equal(by('C').decideBy, 9); // fiber 10. güne öne alınır (A'da yasak sonrası)
  assert.equal(by('D').decideBy, 9);
});

test('decideBy: never before the first day of the plan', () => {
  const options = generateOptions(demoJobs, demoDelay, demoWinterBan, demoFutureJobs);
  for (const o of options.filter((o) => o.id !== 'A')) assert.equal(o.decideBy, 0, o.id); // kanalizasyon 1. güne alınır
});

test('daysToWinterBan: the extra delay that pushes the street into the ban; none once past it', () => {
  assert.equal(daysToWinterBan(17, demoWinterBan), 6); // asphalt ends on day 17, the ban starts on day 22
  assert.equal(daysToWinterBan(22, demoWinterBan), 1);
  assert.equal(daysToWinterBan(23, demoWinterBan), null);
  assert.equal(daysToWinterBan(17, undefined), null);
});
