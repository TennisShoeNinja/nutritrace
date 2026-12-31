<script>
  /**
   * Plan a flex day (fork addition): pick a day, give it extra calories, and
   * see what that makes the other days before saving.
   */
  import Sheet from '../ui/Sheet.svelte';
  import { weekPlan } from '../../lib/weekly-budget.js';
  import { FLEX_KINDS, MAX_EXTRA } from '../../lib/flex-days.js';

  export let open = false;
  export let days = [];       // the week's days, as given to weekPlan()
  export let today = '';
  export let iso = null;      // day to start on
  export let onSave = (_iso, _entry) => {};   // entry null removes the flex day

  const fmt = n => Math.round(n).toLocaleString();
  const name = (d, weekday) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday });

  let picked = null;
  let extra = 500;
  let kind = 'dinner';
  $: choices = days.filter(d => d.iso >= today);

  let wasOpen = false;
  $: if (open !== wasOpen) {
    wasOpen = open;
    if (open) pick(iso ?? choices.find(d => d.extra)?.iso ?? choices.at(-1)?.iso);
  }
  function pick(d) {
    picked = d;
    const cur = days.find(x => x.iso === d);
    extra = cur?.extra || 500;
    kind = cur?.kind || 'dinner';
  }
  const step = by => { extra = Math.min(MAX_EXTRA, Math.max(100, (Number(extra) || 0) + by)); };

  $: amount = Math.min(MAX_EXTRA, Math.round(Number(extra) || 0));
  $: saved = !!days.find(d => d.iso === picked)?.extra;
  $: preview = weekPlan(days.map(d => d.iso === picked ? { ...d, extra: Math.max(0, amount) } : d), today);
  $: flexPlan = preview.days.find(d => d.iso === picked);
  $: others = preview.days.filter(d => d.state !== 'past' && !d.extra);
  $: othersAvg = others.length ? others.reduce((s, d) => s + d.plan, 0) / others.length : null;
  $: clipped = flexPlan && flexPlan.plan < flexPlan.target + amount - 1;

  function save() {
    if (!picked || amount <= 0) return;
    onSave(picked, { extra: amount, kind });
    open = false;
  }
  function remove() {
    onSave(picked, null);
    open = false;
  }
</script>

<Sheet bind:open title="Plan a flex day">
  <form class="fx" on:submit|preventDefault={save}>
    <div class="fx-row" role="group" aria-label="Day">
      {#each choices as d (d.iso)}
        <button type="button" class="fx-chip" class:on={picked === d.iso} aria-pressed={picked === d.iso}
          aria-label={name(d.iso, 'long') + (d.extra ? ', flex day' : '')} on:click={() => pick(d.iso)}>
          {d.iso === today ? 'Today' : name(d.iso, 'short')}
        </button>
      {/each}
    </div>

    <div class="fx-row" role="group" aria-label="What for">
      {#each Object.entries(FLEX_KINDS) as [key, k] (key)}
        <button type="button" class="fx-chip" class:on={kind === key} aria-pressed={kind === key} on:click={() => kind = key}>
          <span class="material-symbols-rounded" aria-hidden="true">{k.icon}</span>{k.label}
        </button>
      {/each}
    </div>

    <div class="fx-amount">
      <button type="button" class="fx-step" aria-label="100 less" on:click={() => step(-100)}>
        <span class="material-symbols-rounded">remove</span>
      </button>
      <label class="fx-field">
        <input type="number" inputmode="numeric" min="1" max={MAX_EXTRA} step="1" required bind:value={extra} />
        <span>extra kcal</span>
      </label>
      <button type="button" class="fx-step" aria-label="100 more" on:click={() => step(100)}>
        <span class="material-symbols-rounded">add</span>
      </button>
    </div>

    {#if flexPlan}
      <div class="fx-preview" aria-live="polite">
        <div><span>{picked === today ? 'Today' : name(picked, 'long')}</span><strong>{fmt(flexPlan.plan)}</strong></div>
        {#if othersAvg != null}<div><span>Other days left, about</span><strong>{fmt(othersAvg)}</strong></div>{/if}
        <div><span>Week budget</span><strong>{fmt(preview.budget)}</strong></div>
      </div>
      {#if clipped}
        <p class="fx-warn">The week can't cover all of that: other days don't go below 80% of their target.</p>
      {/if}
    {/if}

    <button type="submit" class="btn btn-primary fx-save">{saved ? 'Update flex day' : 'Save flex day'}</button>
    {#if saved}<button type="button" class="btn btn-secondary fx-save" on:click={remove}>Remove flex day</button>{/if}
  </form>
</Sheet>

<style>
  .fx { display: flex; flex-direction: column; gap: 16px; padding-bottom: 8px; font-variant-numeric: tabular-nums; }
  .fx-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .fx-chip {
    min-height: 44px; padding: 0 14px; display: inline-flex; align-items: center; gap: 6px;
    border: 1.5px solid var(--border-strong); border-radius: var(--radius-full);
    background: none; color: var(--text-1); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer;
  }
  .fx-chip.on { border-color: var(--accent); background: var(--accent-dim); }
  .fx-chip .material-symbols-rounded { font-size: 18px; }
  .fx-amount { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .fx-step {
    width: 52px; height: 52px; flex: none; border: none; border-radius: 50%; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    background: var(--surface-2); color: var(--text-1);
  }
  .fx-field { display: flex; flex-direction: column; align-items: center; min-width: 0; font-size: 14px; color: var(--text-2); }
  .fx-field input {
    width: 160px; border: none; background: none; text-align: center; padding: 0;
    font: inherit; font-size: 40px; font-weight: 800; color: var(--text-1); appearance: textfield; -moz-appearance: textfield;
  }
  .fx-field input::-webkit-inner-spin-button { display: none; }
  .fx-preview { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: var(--radius-lg); background: var(--surface-2); }
  .fx-preview div { display: flex; justify-content: space-between; gap: 12px; font-size: 15px; color: var(--text-2); }
  .fx-preview strong { color: var(--text-1); }
  .fx-warn { margin: 0; font-size: 14px; color: var(--text-2); }
  .fx-save { width: 100%; min-height: 48px; }
</style>
