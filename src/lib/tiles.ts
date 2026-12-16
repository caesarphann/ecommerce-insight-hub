// KPI tiles with change chips (shared by the pages that show them).
import type { Store } from './store';
import { change, show, value, type MetricKey } from './metrics';
import { monthLabel } from './format';
import { $ } from './page';

/** Builds the tiles once and returns the function that refreshes them. Change = selected month (or last full month) vs the month before. */
export function makeTiles(store: Store, keys: MetricKey[]): () => void {
  const meta = store.data.meta;
  const months = meta.months.months;
  const win = meta.months.window;
  const refEnd = win ? months.indexOf(win[1]) : months.length - 1;
  $('tiles').innerHTML = keys.map((k) => {
    const m = meta.metrics[k];
    return `<div class="tile" id="t-${k}" title="${m?.definition ?? ''}"><div class="tl">${m?.label ?? k.replaceAll('_', ' ')}</div><div class="tv">–</div><div class="tc"></div></div>`;
  }).join('');
  $('tiles').style.setProperty('--n', String(keys.length));
  $('defs').innerHTML = keys.map((k) => `<dt>${meta.metrics[k]?.label ?? k}</dt><dd>${meta.metrics[k]?.definition ?? ''}</dd>`).join('');

  return () => {
    const tot = store.total();
    const sel = store.selected('month');
    const ref = sel.length === 1 ? (sel[0] as number) : refEnd;
    const byMonth = store.byValue('month');
    const cur = byMonth.get(ref), prev = byMonth.get(ref - 1);
    $('tile-note').textContent = ref > 0
      ? `Change chips compare ${monthLabel(months[ref] ?? '')} with ${monthLabel(months[ref - 1] ?? '')}, under the current filters.`
      : '';
    const approx = store.hasFilter('cat') || store.hasFilter('seller') || store.orderLevelFilter();
    for (const k of keys) {
      const el = $(`t-${k}`);
      (el.querySelector('.tv') as HTMLElement).textContent = show(k, value(k, tot), k === 'aov' && approx);
      const ch = cur && prev && cur.ord > 0 && prev.ord > 0
        ? change(k, value(k, cur), value(k, prev), meta.metrics[k]?.better ?? 'higher') : null;
      const chip = el.querySelector('.tc') as HTMLElement;
      chip.textContent = ch?.text ?? '';
      chip.className = `tc ${ch?.tone ?? ''}`;
    }
  };
}
