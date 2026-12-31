/**
 * Weekly calorie budget (fork addition, src/lib/weekly-budget.js):
 * banking, going over, flex days, and the weekly win or loss.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekPlan, weekIsos, weekScore, weekHistory, winStreak } from '../src/lib/weekly-budget.js';

const isos = weekIsos('2026-11-25');                    // Mon 23 .. Sun 29
const day = (i, eaten, logged = eaten > 0, target = 2200, extra = 0) => ({ iso: isos[i], target, eaten, logged, extra });
const week = (...eaten) => isos.map((_, i) => day(i, eaten[i] ?? 0));
const WED = isos[2];
const planned = p => p.days.filter(d => d.state !== 'past').reduce((s, d) => s + d.plan, 0);

test('week runs Monday to Sunday, Sunday included', () => {
  assert.deepEqual([isos[0], isos[6]], ['2026-11-23', '2026-11-29']);
  assert.deepEqual(weekIsos('2026-11-29'), isos);
  assert.equal(weekIsos('2026-11-30')[0], '2026-11-30');
});

test('on target: every day keeps its target', () => {
  const p = weekPlan(week(2200, 2200, 1000), WED);
  assert.equal(p.budget, 15400);
  assert.equal(p.todayPlan, 2200);
  assert.equal(p.todayLeft, 1200);
  assert.equal(p.left, 15400 - 5400);
  assert.equal(p.landing, 15400);
});

test('banked calories go to the days left', () => {
  const p = weekPlan(week(1700, 1700), WED);            // 1000 under, 5 days left
  assert.equal(p.banked, 1000);
  assert.equal(p.todayPlan, 2400);
  assert.equal(p.nextPlan, 2400);
  assert.equal(p.landing, 15400);
});

test('overeating is spread over the days left', () => {
  const p = weekPlan(week(2200, 3200), WED);            // 1000 over
  assert.equal(p.debt, 1000);
  assert.equal(p.todayPlan, 2000);
  assert.equal(p.landing, 15400);
  assert.equal(p.unpaid, 0);
});

test('going over today adjusts the days after it right away', () => {
  const p = weekPlan(week(2200, 2200, 2600), WED);      // 400 over, 4 days after
  assert.equal(p.todayPlan, 2200);
  assert.equal(p.todayLeft, -400);
  assert.equal(p.nextPlan, 2100);
  assert.equal(p.landing, 15400);
});

test('payback stops at 80% of a day and reports what is left over', () => {
  const p = weekPlan(week(2200, 5200), WED);            // 3000 over, 5 x 440 fits
  assert.equal(p.todayPlan, 1760);
  assert.equal(p.unpaid, 800);
  assert.equal(p.landing, 15400 + 800);
});

test('over on the last day: nothing left to adjust', () => {
  const p = weekPlan(week(2200, 2200, 2200, 2200, 2200, 2200, 2700), isos[6]);
  assert.equal(p.unpaid, 500);
  assert.equal(p.nextPlan, null);
  assert.equal(p.landing, 15900);
});

test('a flex day keeps its extra and the other days pay for it', () => {
  const days = week(2200, 2200);
  days[5] = day(5, 0, false, 2200, 800);
  const p = weekPlan(days, WED);
  assert.equal(p.days[5].plan, 3000);
  assert.equal(p.todayPlan, 2000);
  assert.equal(p.budget, 15400);                        // the week doesn't grow
  assert.equal(planned(p), 15400 - 4400);
});

test('banked calories pay for a flex day first', () => {
  const days = week(1800, 1800);
  days[5] = day(5, 0, false, 2200, 800);
  const p = weekPlan(days, WED);
  assert.equal(p.days[5].plan, 3000);
  assert.equal(p.todayPlan, 2200);
});

test('a flex day bigger than the week can carry is cut, not the week', () => {
  const days = week(2200, 2200);
  days[5] = day(5, 0, false, 2200, 3000);               // 4 other days x 440 = 1760
  const p = weekPlan(days, WED);
  assert.equal(p.days[5].plan, 2200 + 1760);
  assert.equal(p.todayPlan, 1760);
  assert.equal(p.unpaid, 0);
  assert.equal(p.landing, 15400);
});

test('only flex days left: they take what was banked', () => {
  const days = week(2000, 2200, 2200, 2200, 2200, 2200);
  days[6] = day(6, 0, false, 2200, 100);
  assert.equal(weekPlan(days, isos[6]).todayPlan, 2400);
});

test('days with different targets still add up to the week', () => {
  const days = week(2200, 4000);
  days[5] = day(5, 0, false, 3000);
  const p = weekPlan(days, WED);
  assert.equal(p.unpaid, 0);
  assert.ok(p.days[5].plan >= 2400 && p.days[5].plan < 3000);
  assert.equal(planned(p), p.budget - 6200);
});

test('unlogged past day counts as on target, also in what is left', () => {
  const p = weekPlan(week(0, 0, 500), WED);
  assert.equal(p.banked, 0);
  assert.equal(p.todayPlan, 2200);
  assert.equal(p.left, 5 * 2200 - 500);
});

test('a past week has no today', () => {
  const p = weekPlan(week(2000, 2000, 2000, 2000, 2000, 2000, 2000), '2026-12-30');
  assert.equal(p.todayPlan, null);
  assert.equal(p.eaten, 14000);
  assert.equal(p.landing, 14000);
});

const flat = (kcal, n = 7) => isos.map((_, i) => ({ target: 2000, eaten: i < n ? kcal : 0, logged: i < n }));

test('a win is 90% to 105% of the budget, ends included', () => {
  assert.equal(weekScore(flat(1800)).result, 'win');
  assert.equal(weekScore(flat(2100)).result, 'win');
  assert.equal(weekScore(flat(1799)).result, 'loss');
  assert.equal(weekScore(flat(2101)).result, 'loss');
});

test('unlogged days count at target; under 5 logged days the week is not scored', () => {
  const s = weekScore(flat(2400, 5));
  assert.equal(s.total, 5 * 2400 + 2 * 2000);
  assert.equal(s.result, 'loss');
  assert.equal(weekScore(flat(2000, 4)).result, null);
});

test('a week keeps the budget it had when the goal changes later', () => {
  assert.equal(weekScore(flat(2400)).result, 'loss');
  assert.equal(weekScore(flat(2400), 7 * 2400).result, 'win');
  const s = weekScore(flat(2400, 6), 7 * 2400);
  assert.equal(s.total, 7 * 2400);
});

test('history lists finished weeks newest first; the streak skips unscored weeks', () => {
  const kcal = { '2026-11-16': 2000, '2026-11-09': 0, '2026-11-02': 2050, '2026-10-26': 3000, '2026-10-19': 2000 };
  const dayOf = iso => { const k = kcal[weekIsos(iso)[0]] || 0; return { iso, target: 2000, eaten: k, logged: k > 0 }; };
  const h = weekHistory(dayOf, WED, '2026-10-21');
  assert.deepEqual(h.map(w => w.result), ['win', null, 'win', 'loss', 'win']);
  assert.equal(h[0].start, '2026-11-16');               // this week isn't finished, so it isn't here
  assert.equal(winStreak(h), 2);
  assert.deepEqual(weekHistory(dayOf, WED, null), []);
});
