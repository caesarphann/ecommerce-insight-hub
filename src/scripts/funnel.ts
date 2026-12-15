// Order funnel (DECISIONS #23, #24, #30): Ordered, Approved, Shipped, Delivered (= closed won), what dropped out
// on the side, and the same funnel broken up by month of order.
import { int, monthLabel, pct, rate } from '../lib/format';
import { mount, palette, type EOption } from '../lib/charts';
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import type { Acc } from '../lib/store';

const STEPS = ['Ordered', 'Approved', 'Shipped', 'Delivered'];
const COLORS = ['--s1', '--s1', '--s1', '--s3'];
const MIN_W = 18; // narrowest trapezoid edge, % of the funnel width, so small steps stay readable

const counts = (a: Acc): number[] => [a.ord, a.ap, a.sh, a.won];

void startPage(['trend'], (store) => {
  const meta = store.data.meta;
  const months = meta.months.months;
  const tiles = makeTiles(store, ['won_rate', 'lost_rate', 'open_rate', 'ontime_rate', 'rated45_rate']);
  const trend = mount($('c-trend'));
  trend.on('click', (p) => store.toggle('month', (p as { dataIndex: number }).dataIndex));
  const table = $('mtable');
  table.addEventListener('click', (e) => {
    const tr = (e.target as HTMLElement).closest('tr[data-code]') as HTMLElement | null;
    if (tr) store.toggle('month', Number(tr.dataset.code));
  });
  table.addEventListener('keydown', (e) => { if (e.key === 'Enter') (e.target as HTMLElement).click(); });

  function drawFunnel(t: Acc): void {
    const c = counts(t);
    const sel = store.selected('month');
    $('fun-title').textContent = sel.length ? `Funnel: orders placed in ${sel.map((i) => monthLabel(months[i] ?? '')).join(', ')}` : 'Funnel: all orders in view';
    const w = c.map((v) => Math.max(MIN_W, (rate(v, t.ord) ?? 0) * 100));
    const rows = STEPS.map((name, i) => {
      const top = i === 0 ? 100 : (w[i - 1] as number), bot = w[i] as number;
      const l = (100 - top) / 2, r = 100 - l, bl = (100 - bot) / 2, br = 100 - bl;
      const prev = i === 0 ? null : rate(c[i] as number, c[i - 1] as number);
      const side = i < 3
        ? `<div class="drop lost"><b>${int(t.stopLost[i] as number)}</b><span>${pct(rate(t.stopLost[i] as number, t.ord) ?? 0)}</span></div>`
          + `<div class="drop open"><b>${int(t.stopOpen[i] as number)}</b><span>${pct(rate(t.stopOpen[i] as number, t.ord) ?? 0)}</span></div>`
        : `<div class="drop lost tot"><b>${int(t.lost)}</b><span>${pct(rate(t.lost, t.ord) ?? 0)} in total</span></div>`
          + `<div class="drop open tot"><b>${int(t.open)}</b><span>${pct(rate(t.open, t.ord) ?? 0)} in total</span></div>`;
      return `<div class="frow"><div class="fname">${name}${i === 3 ? '<small>closed won</small>' : ''}</div>`
        + `<div class="ftrap"><div class="shape" style="background:var(${COLORS[i]});clip-path:polygon(${l}% 0,${r}% 0,${br}% 100%,${bl}% 100%)"></div>`
        + `<div class="ftxt"><b>${pct(rate(c[i] as number, t.ord) ?? 0)}</b> (${int(c[i] as number)})`
        + `<small>${prev === null ? 'of orders placed' : `${pct(prev)} of the step before`}</small></div></div>`
        + `<div class="fside">${side}</div></div>`;
    }).join('');
    $('funnel').innerHTML = `<div class="frow fhead"><div></div><div>Share of orders placed (count)</div>`
      + `<div class="fside"><div>Lost<small>canceled or unavailable</small></div><div>Still open<small>not completed yet</small></div></div></div>${rows}`
      + `<p class="mut sm fnote">Right-hand columns: orders that stopped at that step (rows Ordered to Shipped) and the totals (row Delivered).</p>`;
    $('recon').textContent = `${int(t.won)} delivered + ${int(t.lost)} lost + ${int(t.open)} still open = ${int(t.won + t.lost + t.open)} orders (${int(t.ord)} placed).`
      + (t.won + t.lost + t.open === t.ord ? '' : ' The statuses do not add up: check the build.');
  }

  function drawTable(): void {
    const bm = store.byValue('month');
    const tot = store.total();
    const shade = (v: number | null) => (v === null ? '' : ` style="background:color-mix(in srgb, var(--s1) ${Math.round(8 + v * 42)}%, transparent)"`);
    const cell = (n: number, d: number) => { const v = rate(n, d); return `<td class="num"${shade(v)}>${v === null ? '–' : pct(v)}</td>`; };
    const body = months.map((m, i) => ({ i, m, a: bm.get(i) })).filter((r) => r.a && r.a.ord > 0).map(({ i, m, a }) => {
      const x = a as Acc;
      return `<tr data-code="${i}" tabindex="0" class="${store.isSelected('month', i) ? 'on' : ''}"><td>${monthLabel(m)}${meta.months.partial[i] ? ' <span class="mut">(partial)</span>' : ''}</td>`
        + `<td class="num">${int(x.ord)}</td>${cell(x.ap, x.ord)}${cell(x.sh, x.ord)}${cell(x.won, x.ord)}`
        + `<td class="num">${int(x.lost)}</td><td class="num">${int(x.open)}</td></tr>`;
    }).join('');
    const foot = `<tr class="tot"><td>All in view</td><td class="num">${int(tot.ord)}</td>${cell(tot.ap, tot.ord)}${cell(tot.sh, tot.ord)}${cell(tot.won, tot.ord)}`
      + `<td class="num">${int(tot.lost)}</td><td class="num">${int(tot.open)}</td></tr>`;
    table.innerHTML = '<thead><tr><th>Month of order</th><th class="num">Ordered</th><th class="num">Approved</th><th class="num">Shipped</th>'
      + '<th class="num">Delivered (won)</th><th class="num">Lost</th><th class="num">Still open</th></tr></thead>'
      + `<tbody>${body}</tbody><tfoot>${foot}</tfoot>`;
  }

  function drawTrend(): void {
    const p = palette();
    const bm = store.byValue('month');
    const series = [['Approved', (a: Acc) => a.ap, p.s1], ['Shipped', (a: Acc) => a.sh, p.s2], ['Delivered', (a: Acc) => a.won, p.s3]] as const;
    const sel = new Set(store.selected('month'));
    const axis = { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } };
    trend.setOption({
      animation: false, grid: { left: 52, right: 20, top: 34, bottom: 60 },
      legend: { top: 0, textStyle: { color: p.ink } },
      tooltip: { trigger: 'axis', backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true,
        valueFormatter: (v: number | string) => (typeof v === 'number' ? `${v.toFixed(1)}%` : '–') },
      xAxis: { type: 'category', data: months.map(monthLabel), ...axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45, interval: 0 } },
      yAxis: { type: 'value', ...axis, min: 0, max: 100, axisLabel: { color: p.mut, formatter: '{value}%' } },
      series: series.map(([name, f, color]) => ({
        type: 'line', name, symbol: 'circle', symbolSize: 8, lineStyle: { color, width: 2 }, itemStyle: { color },
        data: months.map((_, i) => { const a = bm.get(i); return a && a.ord > 0 ? { value: (f(a) / a.ord) * 100, itemStyle: { color, opacity: sel.size && !sel.has(i) ? 0.35 : 1 } } : null; }),
      })),
    } as EOption, true);
  }

  return (empty) => {
    tiles();
    $('e-funnel').hidden = !empty;
    $('funnel').hidden = empty;
    $('e-mtable').hidden = !empty;
    table.hidden = empty;
    if (empty) { $('recon').textContent = ''; return; }
    drawFunnel(store.total());
    drawTable();
    drawTrend();
  };
});
