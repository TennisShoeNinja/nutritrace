<script>
  /**
   * "Look back" page of the Diary's week card (fork addition): how the last
   * finished week went and the run of wins and losses, then the viewed
   * week's coach summary: macro averages vs goals, protein days, weight.
   */
  export let recap = null;     // { days, score } of the week looked back on
  export let history = [];     // weekHistory() result, newest first
  export let isos = [];        // the viewed week's 7 dates
  export let ongoing = false;  // the viewed week holds today
  export let summary = null;   // weekNutrition() result
  export let weight = null;    // weekWeight() result
  export let unit = 'lb';
  export let sample = false;   // weights are dev fixtures

  const SHOWN_WEEKS = 8;
  const LABEL = { win: 'Win', loss: 'Loss' };
  const fmt = n => Math.round(n).toLocaleString();
  const date = iso => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const day = (iso, weekday) => new Date(iso + 'T12:00:00').toLocaleDateString(undefined, { weekday });
  const fmtW = v => v == null ? '–' : v.toFixed(1);
  const fmtChange = v => v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1);

  $: s = recap?.score;
  $: logged = (recap?.days || []).filter(d => d.logged);
  $: high = logged.length ? logged.reduce((a, b) => b.eaten > a.eaten ? b : a) : null;
  $: low = logged.length ? logged.reduce((a, b) => b.eaten < a.eaten ? b : a) : null;
  $: avg = logged.length ? logged.reduce((t, d) => t + d.eaten, 0) / logged.length : 0;
  $: flex = (recap?.days || []).filter(d => d.extra).length;
  // One decimal on a loss, so 105.3% doesn't read as a 105% that should have won.
  const pctText = w => (w.result === 'loss' ? w.pct.toFixed(1) : Math.round(w.pct)) + '%';
  $: run = history.slice(0, SHOWN_WEEKS).reverse();
  $: hits = new Map((summary?.proteinDays || []).map(d => [d.iso, d.hit]));
  $: unitLabel = unit === 'lb' ? 'lb' : 'kg';
  $: hasWeights = (weight?.count || 0) > 0;
</script>

<section class="look-back" aria-label="Look back">
  <header class="lb-head">
    <span class="lb-title">Look back</span>
    {#if recap}<span class="lb-meta">{date(recap.days[0].iso)} – {date(recap.days[6].iso)}</span>{/if}
  </header>

  {#if s && s.logged > 0}
    <div class="lb-result">
      <span class="lb-badge {s.result || 'none'}">{LABEL[s.result] || 'Not scored'}</span>
      <span class="lb-line">
        {#if s.result}<strong>{pctText(s)}</strong> of the week's {fmt(s.budget)}
        {:else}{s.logged} of 7 days logged, a score needs 5{/if}
      </span>
    </div>
    <dl class="lb-facts">
      <div><dt>Average day</dt><dd>{fmt(avg)}</dd></div>
      <div><dt>Highest, {day(high.iso, 'short')}</dt><dd>{fmt(high.eaten)}</dd></div>
      <div><dt>Lowest, {day(low.iso, 'short')}</dt><dd>{fmt(low.eaten)}</dd></div>
    </dl>
    {#if flex || s.logged < 7}
      <p class="lb-line">
        {#if flex}{flex} flex {flex === 1 ? 'day' : 'days'}.{/if}
        {#if s.logged < 7}{7 - s.logged} {7 - s.logged === 1 ? 'day' : 'days'} not logged, counted as on target.{/if}
      </p>
    {/if}
  {:else}
    <p class="lb-line">Nothing logged that week. A week is a win when it lands between 90% and 105% of its budget.</p>
  {/if}

  {#if run.length}
    <ol class="lb-run" aria-label="Last {run.length} weeks">
      {#each run as w (w.start)}
        <li class="lb-dot {w.result || 'none'}" aria-label="Week of {date(w.start)}: {LABEL[w.result] || 'not scored'}">
          <span class="material-symbols-rounded" aria-hidden="true">{w.result === 'win' ? 'check' : w.result === 'loss' ? 'close' : 'remove'}</span>
        </li>
      {/each}
    </ol>
  {/if}

  {#if summary}
    <div class="lb-sec">
      <div class="lb-head">
        <span class="lb-title sm">{ongoing ? 'This week so far' : 'Daily average'}</span>
        <span class="lb-meta">{summary.n} {summary.n === 1 ? 'day' : 'days'}{ongoing ? ', today not counted' : ' logged'}</span>
      </div>
      {#if summary.n}
        <div class="lb-macros">
          {#each summary.rows as r (r.key)}
            <span>{r.label}</span>
            <strong>{fmt(r.value)}{r.unit === 'g' ? ' g' : ''}</strong>
            <span class="lb-goal">{#if r.goal != null}{r.min ? 'min' : 'max'} {fmt(r.goal)}{/if}</span>
            <span class="lb-ok material-symbols-rounded" class:ok={r.ok === true} class:miss={r.ok === false}
              role="img" aria-label={r.ok == null ? 'no goal' : r.ok ? 'on goal' : 'off goal'}>{r.ok == null ? '' : r.ok ? 'check_circle' : 'error'}</span>
          {/each}
        </div>
        <p class="lb-line">Protein goal hit <strong>{summary.proteinHit} of {summary.n}</strong> {summary.n === 1 ? 'day' : 'days'}</p>
      {:else}
        <p class="lb-line">No finished days logged yet.</p>
      {/if}
      <div class="lb-days">
        {#each isos as iso, i (iso)}
          <div>
            <span class="lb-dow">{day(iso, 'narrow')}</span>
            <span class="lb-pmark" class:hit={hits.get(iso) === true} class:miss={hits.get(iso) === false}
              role="img" aria-label="{day(iso, 'long')}: protein {hits.get(iso) == null ? 'not counted' : hits.get(iso) ? 'hit' : 'missed'}"></span>
            {#if hasWeights}<span class="lb-w">{fmtW(weight.days[i]?.value)}</span>{/if}
          </div>
        {/each}
      </div>
      <p class="lb-key"><span class="lb-pmark hit" aria-hidden="true"></span> protein goal hit{hasWeights ? ` · weight in ${unitLabel}` : ''}</p>
    </div>
  {/if}

  {#if weight}
    <div class="lb-sec">
      <div class="lb-head">
        <span class="lb-title sm">Weight{#if sample} <em class="lb-sample">sample data</em>{/if}</span>
        <span class="lb-meta">{weight.count} {weight.count === 1 ? 'weigh-in' : 'weigh-ins'}</span>
      </div>
      {#if hasWeights}
        <dl class="lb-facts two">
          <div><dt>7-day average</dt><dd>{fmtW(weight.avg)} {unitLabel}</dd></div>
          <div><dt>vs last week{weight.prevAvg != null ? ` (${fmtW(weight.prevAvg)})` : ''}</dt><dd>{fmtChange(weight.change)} {unitLabel}</dd></div>
        </dl>
      {:else}
        <p class="lb-line">No weigh-ins this week{weight.prevAvg != null ? ` · last week ${fmtW(weight.prevAvg)} ${unitLabel}` : ''}.</p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .look-back {
    background: var(--surface-1); border: 1px solid var(--border); border-radius: var(--radius-xl);
    padding: 18px 16px 16px; display: flex; flex-direction: column; gap: 12px;
    font-variant-numeric: tabular-nums;
  }
  .lb-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .lb-title { font-size: 16px; font-weight: 700; color: var(--text-1); }
  .lb-title.sm { font-size: 14px; }
  .lb-meta { font-size: 13px; color: var(--text-2); }
  .lb-line { margin: 0; font-size: 14px; line-height: 1.4; color: var(--text-2); }
  .lb-line strong { color: var(--text-1); }
  .lb-result { display: flex; align-items: center; gap: 10px; }
  .lb-badge { flex: none; padding: 6px 14px; border-radius: var(--radius-full); font-size: 16px; font-weight: 800; color: var(--text-1); background: var(--surface-3); }
  .lb-badge.win { background: var(--accent); color: #0A0B0F; }
  .lb-badge.loss { background: var(--warning); color: #0A0B0F; }
  .lb-facts { margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .lb-facts.two { grid-template-columns: 1fr 1fr; }
  .lb-facts dt { font-size: 12px; color: var(--text-2); }
  .lb-facts dd { margin: 2px 0 0; font-size: 20px; font-weight: 700; color: var(--text-1); }
  .lb-run { list-style: none; margin: 0; padding: 0; display: flex; gap: 8px; }
  .lb-dot { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--surface-3); color: var(--text-2); }
  .lb-dot.win { background: var(--accent); color: #0A0B0F; }
  .lb-dot.loss { background: var(--warning); color: #0A0B0F; }
  .lb-dot .material-symbols-rounded { font-size: 18px; }
  .lb-sec { border-top: 1px solid var(--border); padding-top: 12px; display: flex; flex-direction: column; gap: 8px; }
  .lb-macros { display: grid; grid-template-columns: 1fr auto auto 20px; gap: 4px 12px; align-items: center; font-size: 14px; color: var(--text-2); }
  .lb-macros strong { color: var(--text-1); text-align: right; }
  .lb-goal { font-size: 13px; text-align: right; }
  .lb-ok { font-size: 18px; line-height: 1; }
  .lb-ok.ok { color: var(--success); }
  .lb-ok.miss { color: var(--warning); }
  .lb-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
  .lb-days div { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .lb-dow { font-size: 12px; font-weight: 700; color: var(--text-2); }
  .lb-pmark { width: 9px; height: 9px; border-radius: 50%; box-sizing: border-box; display: inline-block; flex: none; }
  .lb-pmark.hit { background: var(--success); }
  .lb-pmark.miss { border: 1.5px solid var(--warning); }
  .lb-w { font-size: 12px; color: var(--text-1); }
  .lb-key { margin: 0; font-size: 12px; color: var(--text-2); display: flex; align-items: center; gap: 4px; justify-content: center; }
  .lb-sample { font-style: normal; font-size: 12px; color: var(--warning); }
</style>
