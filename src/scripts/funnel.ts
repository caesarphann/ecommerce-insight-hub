// Order funnel (DECISIONS #23, #24, #30, #31): every order is followed for 30 days after purchase. Ordered, Approved,
// Shipped, Delivered (= closed won) count only what happened inside the window; lost and still-open orders sit on the side.
import { int, monthLabel, pct, rate } from '../lib/format';
import { mount, palette, type EOption } from '../lib/charts';
import { $, startPage } from '../lib/page';
import type { Acc } from '../lib/store';

const MIN_W = 18; // narrowest trapezoid edge, % of the funnel width, so small steps stay readable
const counts = (a: Acc): number[] => [a.wn, a.wap, a.wsh, a.wwon];
const sum = (xs: number[]): number => xs.reduce((x, y) => x + y, 0);

void startPage(['trend'], (store) => {
  const meta = store.data.meta;
  const months = meta.months.months;
  const win = meta.funnel?.window_days ?? 30;
  const steps = [`Ordered`, `Approved`, `Shipped`, `Delivered`];
  const timed = store.data.cols.appr !== undefined;
  document.querySelectorAll<HTMLElement>('[data-win]').forEach((e) => { e.textContent = String(win); });
  $('no-timing').hidden = timed;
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
    $('fun-title').textContent = sel.length
      ? `Orders placed in ${sel.map((i) => monthLabel(months[i] ?? '')).join(', ')}, followed for ${win} days`
      : `All orders in view, followed for ${win} days`;
    const w = c.map((v) => Math.max(MIN_W, (rate(v, t.wn) ?? 0) * 100));
    const lost = sum(t.wlost), open = sum(t.wopen);
    const rows = steps.map((name, i) => {
      const top = i === 0 ? 100 : (w[i - 1] as number), bot = w[i] as number;
      const l = (100 - top) / 2, r = 100 - l, bl = (100 - bot) / 2, br = 100 - bl;
      const prev = i === 0 ? null : rate(c[i] as number, c[i - 1] as number);
      const side = i < 3
        ? `<div class="drop lost"><b>${int(t.wlost[i] as number)}</b><span>${pct(rate(t.wlost[i] as number, t.wn) ?? 0)} of ordered</span></div>`
          + `<div class="drop open"><b>${int(t.wopen[i] as number)}</b><span>${pct(rate(t.wopen[i] as number, t.wn) ?? 0)} of ordered</span></div>`
        : `<div class="drop lost tot"><b>${int(lost)}</b><span>${pct(rate(lost, t.wn) ?? 0)} in total</span></div>`
          + `<div class="drop open tot"><b>${int(open)}</b><span>${pct(rate(open, t.wn) ?? 0)} in total${t.wlate ? ` · ${int(t.wlate)} delivered after day ${win}` : ''}</span></div>`;
      return `<div class="frow"><div class="fname">${name}${i === 3 ? '<small>closed won</small>' : ''}</div>`
        + `<div class="ftrap"><div class="shape" style="background:var(${i === 3 ? '--s3' : '--s1'});clip-path:polygon(${l}% 0,${r}% 0,${br}% 100%,${bl}% 100%)"></div>`
        + `<div class="ftxt"><b>${i === 0 ? int(c[0] as number) : pct(prev ?? 0)}</b>`
        + (i === 0 ? '<small>orders placed</small>'
          : `<small>of ${i === 1 ? 'ordered' : steps[i - 1]?.toLowerCase()}</small>`
            + `<small>${int(c[i] as number)} orders${i === 1 ? '' : ` · ${pct(rate(c[i] as number, t.wn) ?? 0)} of ordered`}</small>`)
        + `</div></div>`
        + `<div class="fside">${side}</div></div>`;
    }).join('');
    $('funnel').innerHTML = `<div class="frow fhead"><div></div><div>Orders that reached each step within ${win} days of purchase</div>`
      + `<div class="fside"><div>Lost<small>canceled or unavailable</small></div><div>Still open at day ${win}<small>not delivered, not lost</small></div></div></div>${rows}`
      + `<p class="mut sm fnote">Right-hand columns: orders that stopped before the step on that row (Delivered row: totals).</p>`;
    $('recon').textContent = `${int(t.wwon)} delivered + ${int(lost)} lost + ${int(open)} still open = ${int(t.wwon + lost + open)} orders followed for ${win} days.`
      + (t.wwon + lost + open === t.wn ? '' : ' The counts do not add up: check the build.')
      + (t.young ? ` ${int(t.young)} more orders were placed less than ${win} days before the data ends and are left out.` : '');
  }

  const pc = (n: number, d: number, shade = true): string => {
    const v = rate(n, d);
    return `<td class="num"${shade && v !== null ? ` style="background:color-mix(in srgb, var(--s1) ${Math.round(8 + v * 42)}%, transparent)"` : ''}>${int(n)} · ${v === null ? '–' : pct(v)}</td>`;
  };
  function drawTable(): void {
    const bm = store.byValue('month');
    const tot = store.total();
    const line = (a: Acc) => `<td class="num">${int(a.wn)}</td>${pc(a.wap, a.wn)}${pc(a.wsh, a.wap)}${pc(a.wwon, a.wsh)}${pc(sum(a.wlost), a.wn, false)}${pc(sum(a.wopen), a.wn, false)}`;
    const body = months.map((m, i) => ({ i, m, a: bm.get(i) })).filter((r) => r.a && r.a.wn > 0).map(({ i, m, a }) =>
      `<tr data-code="${i}" tabindex="0" class="${store.isSelected('month', i) ? 'on' : ''}"><td>${monthLabel(m)}${meta.months.partial[i] ? ' <span class="mut">(partial)</span>' : ''}</td>${line(a as Acc)}</tr>`).join('');
    table.innerHTML = `<thead><tr><th>Month of order</th><th class="num">Orders placed</th><th class="num">Approved<small>% of ordered</small></th>`
      + `<th class="num">Shipped<small>% of approved</small></th><th class="num">Delivered (won)<small>% of shipped</small></th>`
      + `<th class="num">Lost<small>% of ordered</small></th><th class="num">Still open at day ${win}<small>% of ordered</small></th></tr></thead>`
      + `<tbody>${body}</tbody><tfoot><tr class="tot"><td>All in view</td>${line(tot)}</tr></tfoot>`;
  }

  function drawTrend(): void {
    const p = palette();
    const bm = store.byValue('month');
    const series = [['Approved (of ordered)', (a: Acc) => rate(a.wap, a.wn), p.s1], ['Shipped (of approved)', (a: Acc) => rate(a.wsh, a.wap), p.s2],
      ['Delivered (of shipped)', (a: Acc) => rate(a.wwon, a.wsh), p.s3]] as const;
    const sel = new Set(store.selected('month'));
    // The y-axis starts at 80% (the rates all sit near the top); it drops to the next 10% only if a month falls below.
    const lowest = Math.min(100, ...months.flatMap((_, i) => { const a = bm.get(i); return a && a.wn > 0 ? series.map(([, f]) => f(a)).filter((v): v is number => v !== null).map((v) => v * 100) : []; }));
    const floor = lowest < 80 ? Math.floor(lowest / 10) * 10 : 80;
    const axis = { axisLine: { lineStyle: { color: p.line } }, axisLabel: { color: p.mut }, splitLine: { lineStyle: { color: p.line } } };
    trend.setOption({
      animation: false, grid: { left: 52, right: 20, top: 34, bottom: 60 },
      legend: { top: 0, textStyle: { color: p.ink } },
      tooltip: { trigger: 'axis', backgroundColor: p.card, borderColor: p.line, textStyle: { color: p.ink }, confine: true,
        valueFormatter: (v: number | string) => (typeof v === 'number' ? `${v.toFixed(1)}%` : '–') },
      xAxis: { type: 'category', data: months.map(monthLabel), ...axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45, interval: 0 } },
      yAxis: { type: 'value', ...axis, min: floor, max: 100, axisLabel: { color: p.mut, formatter: '{value}%' } },
      series: series.map(([name, f, color]) => ({
        type: 'line', name, symbol: 'circle', symbolSize: 8, lineStyle: { color, width: 2 }, itemStyle: { color },
        data: months.map((_, i) => { const a = bm.get(i); const v = a && a.wn > 0 ? f(a) : null; return v === null ? null : { value: v * 100, itemStyle: { color, opacity: sel.size && !sel.has(i) ? 0.35 : 1 } }; }),
      })),
    } as EOption, true);
  }

  return (empty) => {
    const none = empty || store.total().wn === 0;
    $('e-funnel').hidden = !none;
    $('funnel').hidden = none;
    $('e-mtable').hidden = !none;
    table.hidden = none;
    $('e-trend').hidden = !none;
    $('c-trend').style.visibility = none ? 'hidden' : 'visible';
    if (none) { $('recon').textContent = ''; return; }
    drawFunnel(store.total());
    drawTable();
    drawTrend();
  };
});
