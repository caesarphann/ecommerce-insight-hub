// Executive summary page: KPI tiles + three linked charts over one crossfilter store.
import { DataMissing, loadData } from '../lib/data';
import { Store, type Acc } from '../lib/store';
import { TILES, change, show, value } from '../lib/metrics';
import { catLabel, int, money, monthLabel } from '../lib/format';
import { mount, palette, type EOption } from '../lib/charts';
import { initFilterBar } from '../lib/filterbar';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const status = $('status');

async function main(): Promise<void> {
  let store: Store;
  try {
    store = new Store(await loadData());
  } catch (e) {
    status.textContent = e instanceof DataMissing
      ? 'The data file is not built yet. Run "python -m etl build --zip <path>" and rebuild the site.'
      : `Could not load the data: ${(e as Error).message}`;
    return;
  }
  status.hidden = true;
  $('app').hidden = false;
  const meta = store.data.meta;
  const months = meta.months.months;
  const win = meta.months.window;
  const refEnd = win ? months.indexOf(win[1]) : months.length - 1;

  const trend = mount($('c-trend'));
  const cats = mount($('c-cat'));
  const states = mount($('c-state'));
  let catCodes: number[] = [];
  let stateCodes: number[] = [];
  trend.on('click', (p) => store.toggle('month', (p as { dataIndex: number }).dataIndex));
  cats.on('click', (p) => { const c = catCodes[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('cat', c); });
  states.on('click', (p) => { const c = stateCodes[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('state', c); });

  const tiles = $('tiles');
  tiles.innerHTML = TILES.map((k) => {
    const m = meta.metrics[k];
    return `<div class="tile" id="t-${k}" title="${m?.definition ?? ''}"><div class="tl">${m?.label ?? k}</div><div class="tv">–</div><div class="tc"></div></div>`;
  }).join('');

  function renderTiles(): void {
    const tot = store.total();
    const sel = store.selected('month');
    const ref = sel.length === 1 ? (sel[0] as number) : refEnd;
    const byMonth = store.byValue('month');
    const cur = byMonth.get(ref), prev = byMonth.get(ref - 1);
    $('tile-note').textContent = ref > 0
      ? `Change chips compare ${monthLabel(months[ref] ?? '')} with ${monthLabel(months[ref - 1] ?? '')}, under the current filters.`
      : '';
    for (const k of TILES) {
      const el = $(`t-${k}`);
      (el.querySelector('.tv') as HTMLElement).textContent = show(k, value(k, tot), k === 'aov' && store.hasFilter('cat'));
      const ch = cur && prev && cur.ord > 0 && prev.ord > 0
        ? change(k, value(k, cur), value(k, prev), meta.metrics[k]?.better ?? 'higher') : null;
      const chip = el.querySelector('.tc') as HTMLElement;
      chip.textContent = ch?.text ?? '';
      chip.className = `tc ${ch?.tone ?? ''}`;
    }
  }

  const dim = (sel: boolean, any: boolean) => (!any || sel ? 1 : 0.3);
  function renderCharts(empty: boolean): void {
    for (const id of ['trend', 'cat', 'state']) {
      $(`e-${id}`).hidden = !empty;
      $(`c-${id}`).style.visibility = empty ? 'hidden' : 'visible';
    }
    if (empty) return;
    const p = palette();
    const axis = { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } };
    const tip = { trigger: 'axis' as const, backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true };

    // Trend: revenue bars + orders line by month. The month group ignores its own filter, so every month stays visible.
    const bm = store.byValue('month');
    const anyM = store.hasFilter('month');
    const rev = months.map((_, i) => (bm.get(i)?.rev ?? 0) / 100);
    const ord = months.map((_, i) => bm.get(i)?.ord ?? 0);
    const tOpt: EOption = {
      animation: false, grid: { left: 56, right: 50, top: 28, bottom: 28 },
      tooltip: { ...tip, formatter: (a: unknown) => {
        const i = (a as { dataIndex: number }[])[0]?.dataIndex ?? 0;
        return `${monthLabel(months[i] ?? '')}${meta.months.partial[i] ? ' (partial month)' : ''}<br/>Revenue ${money(rev[i] ?? 0)}<br/>Orders ${int(ord[i] ?? 0)}`;
      } },
      xAxis: { type: 'category', data: months.map(monthLabel), ...axis, splitLine: { show: false } },
      yAxis: [
        { type: 'value', ...axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        { type: 'value', ...axis, splitLine: { show: false }, axisLabel: { color: p.mut } },
      ],
      series: [
        { type: 'bar', name: 'Revenue', data: rev.map((v, i) => ({ value: v, itemStyle: {
            color: p.s1, opacity: dim(store.isSelected('month', i), anyM) * (meta.months.partial[i] ? 0.55 : 1),
            borderColor: p.s1, borderType: meta.months.partial[i] ? 'dashed' : 'solid', borderWidth: meta.months.partial[i] ? 1 : 0 } })) },
        { type: 'line', name: 'Orders', yAxisIndex: 1, data: ord, symbol: 'circle', symbolSize: 5, lineStyle: { color: p.s2, width: 2 }, itemStyle: { color: p.s2 } },
      ],
    };
    trend.setOption(tOpt, true);

    // Top categories (horizontal), selected ones always shown.
    const bc = [...store.byValue('cat')].filter(([, a]) => a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
    const keep = new Set([...bc.slice(0, 10).map(([c]) => c), ...store.selected('cat')]);
    const rows = bc.filter(([c]) => keep.has(c));
    catCodes = rows.map(([c]) => c);
    const anyC = store.hasFilter('cat');
    cats.setOption({
      animation: false, grid: { left: 150, right: 24, top: 8, bottom: 24 },
      tooltip: { ...tip, trigger: 'item', formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; const r = rows[i]; return `${catLabel(store.names.cat[r?.[0] ?? 0] ?? '')}<br/>Revenue ${money((r?.[1].rev ?? 0) / 100)}`; } },
      xAxis: { type: 'value', ...axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
      yAxis: { type: 'category', inverse: true, data: rows.map(([c]) => catLabel(store.names.cat[c] ?? '')), ...axis, splitLine: { show: false } },
      series: [{ type: 'bar', data: rows.map(([c, a]) => ({ value: a.rev / 100, itemStyle: { color: p.s1, opacity: dim(store.isSelected('cat', c), anyC) } })) }],
    } satisfies EOption, true);

    // Revenue by state (all states, sorted).
    const bs = [...store.byValue('state')].filter(([, a]) => a.rev > 0).sort((a, b) => b[1].rev - a[1].rev);
    stateCodes = bs.map(([c]) => c);
    const anyS = store.hasFilter('state');
    states.setOption({
      animation: false, grid: { left: 56, right: 16, top: 8, bottom: 28 },
      tooltip: { ...tip, trigger: 'item', formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; const r = bs[i]; return `${store.names.state[r?.[0] ?? 0] ?? ''}<br/>Revenue ${money((r?.[1].rev ?? 0) / 100)}<br/>Orders ${int(r?.[1].ord ?? 0)}`; } },
      xAxis: { type: 'category', data: bs.map(([c]) => store.names.state[c] ?? ''), ...axis, splitLine: { show: false } },
      yAxis: { type: 'value', ...axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
      series: [{ type: 'bar', data: bs.map(([c, a]) => ({ value: a.rev / 100, itemStyle: { color: p.s1, opacity: dim(store.isSelected('state', c), anyS) } })) }],
    } satisfies EOption, true);
  }

  const bar = initFilterBar(store);
  function render(): void {
    const t0 = performance.now();
    const tot: Acc = store.total();
    const empty = tot.ord === 0 && tot.rev === 0;
    renderTiles();
    renderCharts(empty);
    bar();
    const ms = performance.now() - t0;
    $('perf').textContent = `Redraw ${ms.toFixed(0)} ms · ${int(tot.ord)} orders in view of ${int(meta.orders)}`;
  }
  store.subscribe(render);
  store.syncLinks();
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  render();

  $('defs').innerHTML = TILES.map((k) => `<dt>${meta.metrics[k]?.label ?? k}</dt><dd>${meta.metrics[k]?.definition ?? ''}</dd>`).join('');
}
void main();
