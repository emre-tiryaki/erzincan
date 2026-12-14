import { describe, expect, it } from 'vitest';
import { defaultDelay, getBrokenPlan, getOptions, getPlan, recommend } from './api.ts';

describe('api', () => {
  it('breaks the plan by keeping the order and waiting (option A)', () => {
    const broken = getBrokenPlan(defaultDelay);
    expect(broken.finishDay).toBeGreaterThan(getPlan().finishDay);
    expect(broken).toEqual(getOptions(defaultDelay).find((o) => o.id === 'A')!.plan);
  });

  it('recommends the cheapest option without rule violations', () => {
    const options = getOptions(defaultDelay);
    const id = recommend(options);
    const pick = options.find((o) => o.id === id)!;
    expect(pick.violations).toEqual([]);
    for (const o of options.filter((x) => !x.violations.length)) expect(pick.cost).toBeLessThanOrEqual(o.cost);
  });

  it('never recommends an option that bends a rule', () => {
    expect(recommend(getOptions(defaultDelay))).not.toBe('B');
  });
});
