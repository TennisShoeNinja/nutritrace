<script>
  /**
   * "This week", the Diary's first card (fork addition): what's left of the
   * week's budget, what that makes today, and each day's share of it. Data
   * and math come from TodayWeekCard.svelte and src/lib/weekly-budget.js.
   */
  import { WIN_BAND } from '../../lib/weekly-budget.js';
  import { FLEX_KINDS } from '../../lib/flex-days.js';

  export let p;               // weekPlan() result
  export let score = null;    // weekScore() result, used once the week is over
  export let streak = 0;      // weeks won in a row
  export let onFlex = (_iso) => {};

  const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const fmt = n => Math.round(n).toLocaleString();
  const fmtShort = n => n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
  const dayName = iso => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' });
  const dateLabel = iso => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  $: weekOver = p.days.every(d => d.state === 'past');
  $: inWeek = p.todayPlan != null;
  $: maxBar = Math.max(...p.days.map(d => Math.max(d.eaten, d.plan)), 1);
  $: bars = p.days.map(d => {
        const unlogged = d.state === 'past' && !d.logged;
        const shown = d.state === 'past' && d.logged ? d.eaten : Math.max(d.plan, d.eaten);
        const flex = d.extra ? `, flex day` : '';
        return {
          ...d,
          unlogged,
          dow: DOW[new Date(d.iso + 'T12:00:00').getDay()],
          heightPct: Math.round(shown / maxBar * 100),
          fillPct: Math.min(100, Math.round(d.eaten / Math.max(shown, 1) * 100)),
          over: d.eaten > d.plan,
          label: unlogged ? '–' : fmtShort(d.state === 'past' ? d.eaten : Math.max(d.plan, d.eaten)),
          icon: d.extra ? (FLEX_KINDS[d.kind] || FLEX_KINDS.other).icon : null,
          aria: unlogged ? `${dayName(d.iso)}: nothing logged, counted as on target${flex}`
            : d.state === 'past' ? `${dayName(d.iso)}: ${fmt(d.eaten)} eaten, target ${fmt(d.target)}${flex}`
            : `${dayName(d.iso)}: plan ${fmt(d.plan)}${d.state === 'today' ? `, ${fmt(d.eaten)} eaten` : ''}${flex}. Set flex day`,
        };
      });

  $: usedPct = Math.min(100, Math.max(0, Math.round((p.budget - p.left) / Math.max(p.budget, 1) * 100)));
  $: missed = p.days.filter(d => d.state === 'past' && !d.logged).length;
  $: landsWin = p.landing <= p.budget * WIN_BAND.max / 100;
</script>

<section class="week-card" aria-label="This week">
  <header class="wc-head">
    <span class="wc-title">{inWeek ? 'This week' : `${dateLabel(p.days[0].iso)} – ${dateLabel(p.days[6].iso)}`}</span>
    {#if streak > 0}
      <span class="wc-streak">
        <span class="material-symbols-rounded" aria-hidden="true">local_fire_department</span>{streak}-week streak
      </span>
    {:else if inWeek}
      <span class="wc-range">{dateLabel(p.days[0].iso)} – {dateLabel(p.days[6].iso)}</span>
    {/if}
  </header>

  <div class="wc-big">
    <span class="wc-left">{fmt(weekOver ? p.landing : Math.abs(p.left))}</span>
    <span class="wc-sub">
      {#if weekOver}kcal of a {fmt(score?.budget ?? p.budget)} week · {score?.result ?? 'not scored'}
      {:else if !inWeek}kcal for the week
      {:else}kcal {p.left < 0 ? 'over' : 'left'} this week · {fmt(p.budget)} budget{/if}
    </span>
  </div>

  <div class="wc-track" role="img" aria-label="{usedPct}% of the week's budget used">
    <span class="wc-fill" class:over={p.left < 0} style="width:{usedPct}%"></span>
  </div>

  {#if !weekOver}
    <div class="wc-tiles">
      <div class="wc-tile">
        <span class="wc-cap">{inWeek ? 'Today' : 'Usual day'}</span>
        <span class="wc-val">{fmt(inWeek ? p.todayPlan : p.nextPlan ?? 0)}</span>
        <span class="wc-cap">
          {#if !inWeek}planned{:else if p.todayLeft >= 0}{fmt(p.todayLeft)} left{:else}{fmt(-p.todayLeft)} over{/if}
        </span>
      </div>
      <div class="wc-tile">
        {#if p.debt > 0}
          <span class="wc-cap">Over so far</span>
          <span class="wc-val warn">{fmt(p.debt)}</span>
          <span class="wc-cap">shared over days left</span>
        {:else}
          <span class="wc-cap">Banked</span>
          <span class="wc-val" class:good={p.banked > 0}>{p.banked > 0 ? '+' : ''}{fmt(p.banked)}</span>
          <span class="wc-cap">{p.banked > 0 ? 'added to days left' : 'nothing yet'}</span>
        {/if}
      </div>
    </div>
  {/if}

  <div class="wc-bars">
    {#each bars as b (b.iso)}
      <!-- svelte-ignore a11y-no-static-element-interactions -->
      <svelte:element
        this={b.state === 'past' ? 'div' : 'button'}
        type={b.state === 'past' ? null : 'button'}
        role={b.state === 'past' ? 'img' : null}
        class="wc-col" class:today={b.state === 'today'}
        aria-label={b.aria}
        on:click={() => b.state !== 'past' && onFlex(b.iso)}
      >
        <span class="wc-num">{b.label}</span>
        <span class="wc-bar-area">
          <span class="wc-bar wc-{b.state}" class:unlogged={b.unlogged} class:flex={b.extra} style="height:{b.heightPct}%">
            <span class="wc-bar-fill" class:over={b.over} style="height:{b.fillPct}%"></span>
          </span>
        </span>
        <span class="wc-dow">{b.dow}</span>
        <span class="wc-icon material-symbols-rounded" aria-hidden="true">{b.icon ?? ''}</span>
      </svelte:element>
    {/each}
  </div>

  {#if !weekOver}
    <p class="wc-note">
      {#if p.unpaid > 0}
        The days left can't absorb all of it. The week lands <strong>{fmt(p.unpaid)} over</strong>{landsWin ? ', still a win' : ''}.
      {:else if inWeek && p.todayLeft < 0 && p.nextPlan != null}
        Today went over, so a usual day is now <strong>{fmt(p.nextPlan)}</strong>.
      {:else}
        Eat to plan and the week lands on budget.
      {/if}
      {#if missed}{missed} {missed === 1 ? 'day' : 'days'} not logged, counted as on target.{/if}
    </p>
    <button type="button" class="wc-flex-btn" on:click={() => onFlex(null)}>
      <span class="material-symbols-rounded" aria-hidden="true">event_available</span>Plan a flex day
    </button>
  {/if}
</section>

<style>
  .week-card {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    padding: 18px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    font-variant-numeric: tabular-nums;
  }
  .wc-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 28px; }
  .wc-title { font-size: 16px; font-weight: 700; color: var(--text-1); }
  .wc-range { font-size: 14px; color: var(--text-2); }
  .wc-streak {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 4px 10px 4px 6px; border-radius: var(--radius-full);
    background: var(--accent-dim); color: var(--text-1);
    font-size: 13px; font-weight: 700;
  }
  .wc-streak .material-symbols-rounded { font-size: 18px; color: var(--accent); }

  .wc-big { display: flex; flex-direction: column; gap: 4px; }
  .wc-left { font-size: 52px; font-weight: 800; line-height: 1; letter-spacing: -0.03em; color: var(--text-1); }
  .wc-sub { font-size: 14px; color: var(--text-2); }
  .wc-track { height: 12px; border-radius: 6px; background: var(--surface-3); overflow: hidden; }
  .wc-fill { display: block; height: 100%; background: var(--accent); border-radius: 6px; transition: width var(--dur-slow) var(--ease-out); }
  .wc-fill.over { background: var(--warning); }

  .wc-tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .wc-tile {
    display: flex; flex-direction: column; gap: 2px; min-width: 0;
    padding: 12px; border-radius: var(--radius-lg); background: var(--surface-2);
  }
  .wc-cap { font-size: 13px; color: var(--text-2); }
  .wc-val { font-size: 24px; font-weight: 700; line-height: 1.15; color: var(--text-1); }
  .wc-val.good { color: var(--success); }
  .wc-val.warn { color: var(--warning); }

  .wc-bars { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
  .wc-col {
    display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0;
    padding: 6px 2px 2px; border: none; border-radius: var(--radius-md);
    background: none; color: inherit; font: inherit;
  }
  button.wc-col { cursor: pointer; }
  .wc-col.today { background: var(--surface-2); }
  .wc-num { font-size: 12px; font-weight: 600; color: var(--text-2); }
  .wc-bar-area { height: 88px; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
  .wc-bar {
    position: relative; width: 78%; min-height: 4px; box-sizing: border-box;
    border-radius: 8px; overflow: hidden; background: var(--surface-3);
  }
  .wc-bar.flex { background: color-mix(in srgb, var(--accent-2) 35%, var(--surface-3)); }
  .wc-bar.unlogged { border: 1.5px dashed var(--border-strong); background: none; }
  .wc-bar-fill { position: absolute; left: 0; right: 0; bottom: 0; background: var(--accent); }
  .wc-bar-fill.over { background: var(--warning); }
  .wc-dow { font-size: 13px; font-weight: 700; color: var(--text-2); }
  .wc-col.today .wc-dow, .wc-col.today .wc-num { color: var(--text-1); }
  .wc-icon { font-size: 16px; height: 16px; line-height: 1; color: var(--text-2); }

  .wc-note { margin: 0; font-size: 14px; line-height: 1.4; color: var(--text-2); }
  .wc-note strong { color: var(--text-1); }
  .wc-flex-btn {
    min-height: 48px; display: flex; align-items: center; justify-content: center; gap: 8px;
    border: none; border-radius: var(--radius-lg); cursor: pointer;
    background: var(--accent-dim); color: var(--text-1); font: inherit; font-size: 15px; font-weight: 700;
  }
  .wc-flex-btn .material-symbols-rounded { font-size: 20px; }
</style>
