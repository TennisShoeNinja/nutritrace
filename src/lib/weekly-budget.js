/**
 * weekly-budget.js: the week's calories as one budget (fork addition).
 *
 * The budget is the sum of each day's own calorie target, and the days left
 * always share what is left of it:
 * - Banking: calories not eaten are spread evenly over the days left.
 * - Going over: the overage is taken evenly from the days left, never below
 *   DAY_FLOOR of a day's own target. What can't fit is reported as `unpaid`.
 * - Flex days: a day with `extra` calories keeps them while the other days
 *   pay for them. Only when those are all at the floor is a flex day cut.
 * - A past day with nothing logged counts as on target: unknown, so neither
 *   banked nor over.
 */
import { shiftWeek } from './week-summary.js';

export const DAY_FLOOR = 0.8;
/** A win lands the week inside this share of its budget, ends included. */
export const WIN_BAND = { min: 90, max: 105 };
/** Fewer logged days than this and the week isn't scored: most of it would be a guess. */
export const MIN_LOGGED_DAYS = 5;

const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
/** What a finished day took from the budget. */
const spent = d => d.logged ? d.eaten : d.target;

/** Share `pool` kcal over `days`: { plan: Map iso → kcal, unpaid }. */
function share(days, pool) {
  const plan = new Map(days.map(d => [d.iso, d.target + (d.extra || 0)]));
  const normal = days.filter(d => !d.extra);
  const flex = days.filter(d => d.extra);
  const diff = pool - sum(days, d => plan.get(d.iso));
  if (diff >= 0) {
    const takers = normal.length ? normal : flex;
    for (const d of takers) plan.set(d.iso, plan.get(d.iso) + diff / takers.length);
    return { plan, unpaid: 0 };
  }
  let owed = -diff;
  for (const group of [normal, flex]) {
    let open = group;
    while (owed > 0.5 && open.length) {
      const each = owed / open.length;
      for (const d of open) {
        const cut = Math.min(each, plan.get(d.iso) - d.target * DAY_FLOOR);
        plan.set(d.iso, plan.get(d.iso) - cut);
        owed -= cut;
      }
      open = open.filter(d => plan.get(d.iso) > d.target * DAY_FLOOR + 0.01);
    }
  }
  return { plan, unpaid: owed > 0.5 ? owed : 0 };
}

/**
 * @param {Array<{iso: string, target: number, eaten: number, logged: boolean, extra?: number}>} days
 *   The week's days in order; `extra` is a flex day's added kcal.
 * @param {string} today YYYY-MM-DD (local).
 */
export function weekPlan(days, today) {
  const past = days.filter(d => d.iso < today);
  const now = days.find(d => d.iso === today);
  const rest = days.filter(d => d.iso >= today);

  const budget = sum(days, d => d.target);
  const pool = budget - sum(past, spent);
  const balance = sum(past, d => spent(d) - d.target);   // positive = over so far

  let { plan, unpaid } = share(rest, pool);
  // Already past today's plan: the days after it adjust now, not tomorrow.
  if (now && now.eaten > plan.get(now.iso)) {
    const after = share(rest.slice(1), pool - now.eaten);
    plan = new Map([[now.iso, plan.get(now.iso)], ...after.plan]);
    unpaid = after.unpaid;
  }

  const out = days.map(d => ({
    ...d,
    state: d.iso < today ? 'past' : d.iso === today ? 'today' : 'future',
    plan: Math.round(plan.get(d.iso) ?? d.target + (d.extra || 0)),
  }));
  const todayPlan = now ? Math.round(plan.get(now.iso)) : null;
  // Where the week ends if every day left is eaten to plan.
  const landing = sum(past, spent)
    + sum(rest, d => d === now ? Math.max(d.eaten, plan.get(d.iso)) : plan.get(d.iso));

  return {
    days: out,
    budget,
    eaten: sum(days, d => d.iso <= today ? d.eaten : 0),
    left: pool - (now ? now.eaten : 0),
    daysLeft: rest.length,
    debt: Math.round(Math.max(0, balance)),
    banked: Math.round(Math.max(0, -balance)),
    unpaid: Math.round(unpaid),
    landing: Math.round(landing),
    todayPlan,
    todayLeft: now ? todayPlan - now.eaten : null,
    // A usual day after today; a flex day's plan would misstate the rest.
    nextPlan: (out.find(d => d.state === 'future' && !d.extra) ?? out.find(d => d.state === 'future'))?.plan ?? null,
  };
}

/**
 * Score a finished week: { result: 'win' | 'loss' | null, pct, total, budget, logged }.
 * `budget` is what the week was planned with when that is known, so changing
 * the calorie goal later doesn't rescore it.
 */
export function weekScore(days, budget) {
  const targets = sum(days, d => d.target);
  const b = budget > 0 ? budget : targets;
  const logged = days.filter(d => d.logged);
  // Days not logged count at target, scaled to the budget the week had.
  const total = sum(logged, d => d.eaten) + sum(days, d => d.logged ? 0 : d.target) * b / (targets || 1);
  const pct = b > 0 ? total / b * 100 : 0;
  const result = logged.length < MIN_LOGGED_DAYS ? null
    : pct >= WIN_BAND.min && pct <= WIN_BAND.max ? 'win' : 'loss';
  return { result, pct, total: Math.round(total), budget: Math.round(b), logged: logged.length };
}

/**
 * Every finished week, newest first, back to the one holding `first`.
 * @param {(iso: string) => object} dayOf a day as weekPlan takes it
 * @param {Record<string, number>} budgets week's first date → its budget at the time
 */
export function weekHistory(dayOf, today, first, budgets = {}) {
  const out = [];
  if (!first) return out;
  for (let isos = shiftWeek(weekIsos(today)); isos[6] >= first; isos = shiftWeek(isos)) {
    out.push({ start: isos[0], end: isos[6], ...weekScore(isos.map(dayOf), budgets[isos[0]]) });
  }
  return out;
}

/** Wins in a row, newest first. A loss ends it; a week that isn't scored is skipped. */
export function winStreak(history) {
  let n = 0;
  for (const w of history) {
    if (w.result === 'loss') break;
    if (w.result === 'win') n++;
  }
  return n;
}

/** The 7 YYYY-MM-DD dates of the Monday-to-Sunday week holding `iso`. */
export function weekIsos(iso) {
  const anchor = new Date(iso + 'T12:00:00');
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - (anchor.getDay() + 6) % 7 + i);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return out;
}
