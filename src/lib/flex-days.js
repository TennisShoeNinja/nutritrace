/**
 * flex-days.js: the days given extra calories (fork addition). Saved in the
 * synced `flexDays` setting as { 'YYYY-MM-DD': { extra: kcal, kind } }.
 */
export const FLEX_KINDS = {
  dinner:   { label: 'Dinner out', icon: 'restaurant' },
  training: { label: 'Training',   icon: 'fitness_center' },
  travel:   { label: 'Travel',     icon: 'flight' },
  other:    { label: 'Other',      icon: 'star' },
};
export const MAX_EXTRA = 5000;

/** A day's flex entry as weekPlan() takes it; anything malformed is no flex day. */
export function flexOf(flexDays, iso) {
  const f = flexDays?.[iso];
  const extra = Math.round(Number(f?.extra));
  if (!(extra > 0)) return { extra: 0, kind: null };
  return { extra: Math.min(extra, MAX_EXTRA), kind: FLEX_KINDS[f.kind] ? f.kind : 'other' };
}
