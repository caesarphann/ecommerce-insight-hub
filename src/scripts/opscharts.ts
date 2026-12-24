// Operations charts below the funnel (Milestone 6, DECISIONS #53). Every chart follows the cross-filters.
import { catLabel, int, money, monthLabel, pct, tipHtml } from '../lib/format';
import { barView, mount, palette, theme, type Row } from '../lib/charts';
import { type Acc, type Store } from '../lib/store';
import { $ } from '../lib/page';
import { DIST_NAMES, LATENESS_NAMES, bandOf } from '../lib/bands';
import { SHIP_NAMES, WEIGHT_EDGES, WEIGHT_NAMES, shipBand } from '../lib/measures';

const MIN_DELIVERED = 20;
const MIN_ORDERS = 30;

export function opsCharts(store: Store): () => void {
  const { meta, cols } = store.data;
  const months = meta.months.months;
  const full = months.map((_, i) => i).filter((i) => !meta.months.partial[i]);
  const last12 = full.slice(-12);
  const short = (i: number): string => { const ym = months[i] ?? ''; return `${monthLabel(ym).slice(0, 3)} ${ym.slice(2, 4)}`; };
  const lostCodes = new Set((meta.funnel?.lost ?? ['canceled', 'unavailable']).map((n) => meta.lookups.status.indexOf(n)));
  const otherSeller = meta.lookups.seller.length - 1;
  const epoch = new Date(`${meta.epoch}T00:00:00Z`).getTime();
  const firstDay = months.map((ym) => Math.round((new Date(`${ym}-01T00:00:00Z`).getTime() - epoch) / 86400000));

  const lost = mount($('c-lost'));
  const target = mount($('c-target'));
  const distd = barView($('c-distd'), store, 'dist');
  const ship = mount($('c-ship'));
  const lsell = barView($('c-lsell'), store, 'seller');
  const cancel = barView($('c-cancel'), store, 'cat');
  const review = barView($('c-review'), store, 'lbl');
  const lwday = barView($('c-lwday'), store, 'wday');
  const weight = mount($('c-weight'));
  const back = barView($('c-back'), store, 'month');
  const same = cols.same ? mount($('c-same')) : null;
  $('same-card').hidden = !same;
  // The card wrapper stands in for the grid cell, so the card fills it.
  $('same-card').style.display = same ? 'grid' : '';

  // Late-rate target: a typed value, or the late rate of the last N days of the period in view.
  const mode = $<HTMLSelectElement>('t-mode'), input = $<HTMLInputElement>('t-value');
  mode.addEventListener('change', () => drawTarget());
  input.addEventListener('input', () => drawTarget());

  function drawTarget(): void {
    const p = palette();
    const t = theme(p);
    const by = store.byValue('month');
    const scope = store.monthScope();
    const rate = full.map((i) => { const a = by.get(i); return a && a.ln ? (a.lsum / a.ln) * 100 : null; });
    let goal: number | null = null, note = '';
    $('t-fixed').hidden = mode.value !== 'fixed';
    if (mode.value === 'fixed') {
      const v = Number(input.value);
      goal = input.value !== '' && v >= 0 && v <= 100 ? v : null;
    } else {
      const last = scope.size ? Math.max(...scope) : (full[full.length - 1] as number);
      const end = (firstDay[last + 1] ?? (firstDay[last] as number) + 31) - 1, start = end - Number(mode.value) + 1;
      let late = 0, n = 0;
      store.scan(['month'], (i) => {
        const d = cols.day[i] as number;
        if (d < start || d > end || cols.first[i] !== 1 || cols.late[i] == null) return;
        late += cols.late[i] as number; n++;
      });
      goal = n ? (late / n) * 100 : null;
     note = goal === null ? 'No delivered orders in those days.' : `Target ${goal.toFixed(1)}% (${int(n)} delivered orders to the end of ${monthLabel(months[last] ?? '')}).`;
    }
    const inView = full.map((i, n) => (scope.has(i) ? rate[n] : null)).filter((v): v is number => v != null);
    if (goal !== null && inView.length) note += ` Months in view above target: ${inView.filter((v) => v > (goal as number)).length} of ${inView.length}.`;
    $('t-note').textContent = note;
    target.setOption({
      animation: false, grid: { left: 44, right: 16, top: 12, bottom: 52 },
      tooltip: { trigger: 'axis', ...t.tip, valueFormatter: (v: unknown) => (typeof v === 'number' ? `${v.toFixed(1)}%` : '–') },
      xAxis: { type: 'category', data: full.map(short), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
      yAxis: { type: 'value', min: 0, ...t.axis, axisLabel: { color: p.mut, formatter: '{value}%' } },
      series: [
        { type: 'line', name: 'Late rate', symbol: 'circle', lineStyle: { color: p.s1, width: 2 }, itemStyle: { color: p.s1 },
          data: rate.map((v, n) => ({ value: v, symbolSize: scope.has(full[n] as number) ? 10 : 6 })) },
        { type: 'line', name: 'Target', symbol: 'none', data: full.map(() => goal), lineStyle: { color: p.s2, width: 2, type: 'dashed' }, itemStyle: { color: p.s2 } },
      ],
    }, true);
  }

  /** Bars for one dimension from its accumulators: value, tooltip lines and which rows to show. */
  function rows(codes: number[], by: Map<number, Acc>, label: (c: number) => string, val: (a: Acc) => number | null, lines: (a: Acc) => string[]): Row[] {
    return codes.map((c) => {
      const a = by.get(c);
      return { code: c, label: label(c), value: a ? val(a) : null, tip: tipHtml(label(c), a ? lines(a) : ['No orders']) };
    });
  }
  const lateRate = (a: Acc): number | null => (a.ln ? (a.lsum / a.ln) * 100 : null);
  const lateLines = (a: Acc): string[] => [`Late rate ${a.ln ? pct(a.lsum / a.ln) : '–'}`, `Delivered orders ${int(a.ln)}`];
  const days = (a: Acc): number | null => (a.dn ? a.dsum / a.dn : null);
  const dayLines = (a: Acc): string[] => [`Avg delivery ${a.dn ? (a.dsum / a.dn).toFixed(1) : '–'} days`, `Delivered orders ${int(a.dn)}`];
  const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

  return () => {
    const p = palette();
    const t = theme(p);
    const scope = store.monthScope();

    // Revenue on cancelled and late orders, by month. `olate` marks every item; older data only marks the first one.
    {
      const flag = cols.olate ?? cols.late;
      const col = new Map(last12.map((m, n) => [m, n]));
      const cancelled = last12.map(() => 0), late = last12.map(() => 0);
      store.scan(['month'], (i) => {
        const n = col.get(store.monthIdx[i] as number);
        if (n === undefined) return;
        if (lostCodes.has(cols.status[i] as number)) cancelled[n] = (cancelled[n] as number) + (cols.price[i] as number) / 100;
        else if (flag[i] === 1) late[n] = (late[n] as number) + (cols.price[i] as number) / 100;
      });
      const series = (name: string, data: number[], color: string) => ({ type: 'bar', name, itemStyle: { color },
        data: data.map((v, n) => ({ value: Math.round(v), itemStyle: { opacity: !scope.size || scope.has(last12[n] as number) ? 1 : 0.35 } })) });
      lost.setOption({
        animation: false, grid: { left: 60, right: 12, top: 32, bottom: 52 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...t.tip, valueFormatter: (v: unknown) => money(v as number) },
        xAxis: { type: 'category', data: last12.map(short), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series('Cancelled', cancelled, p.s2), series(cols.olate ? 'Delivered late' : 'Delivered late (first item)', late, p.s1)],
      }, true);
    }

    drawTarget();

    distd.draw(rows(range(DIST_NAMES.length), store.byValue('dist'), (c) => DIST_NAMES[c] ?? '', days, dayLines), { fmt: (v) => `${v.toFixed(0)} d`, rotate: 30, bottom: 60 });

    // Approval to shipping (first rows carry both days).
    {
      const n = SHIP_NAMES.map(() => 0);
      store.scan([], (i) => {
        const a = cols.appr?.[i], s = cols.ship?.[i];
        if (cols.first[i] === 1 && a != null && s != null) { const b = shipBand(s - a); n[b] = (n[b] as number) + 1; }
      });
      const all = n.reduce((x, v) => x + v, 0);
      ship.setOption({
        animation: false, grid: { left: 56, right: 16, top: 12, bottom: 28 },
        tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; return tipHtml(SHIP_NAMES[i] ?? '', [`${int(n[i] ?? 0)} orders`, `${all ? (((n[i] ?? 0) / all) * 100).toFixed(1) : '0'}% of shipped orders`]); } },
        xAxis: { type: 'category', data: SHIP_NAMES, ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => int(v) } },
        series: [{ type: 'bar', data: n, itemStyle: { color: p.s1 } }],
      }, true);
    }

    const bs = store.byValue('seller');
    const sellers = [...bs].filter(([c, a]) => c !== otherSeller && (a.ln >= MIN_DELIVERED || store.isSelected('seller', c)) && a.ln > 0)
      .sort((a, b) => (lateRate(b[1]) ?? 0) - (lateRate(a[1]) ?? 0)).map(([c]) => c);
    lsell.draw(rows(sellers, bs, (c) => (store.names.seller[c] ?? '').replace('Seller ', 'S'), lateRate, lateLines), { fmt: (v) => `${v.toFixed(0)}%` });

    const bc = store.byValue('cat');
    const lostRate = (a: Acc): number | null => (a.ord ? (a.lost / a.ord) * 100 : null);
    const cats = [...bc].filter(([c, a]) => a.ord >= MIN_ORDERS || (store.isSelected('cat', c) && a.ord > 0))
      .sort((a, b) => (lostRate(b[1]) ?? 0) - (lostRate(a[1]) ?? 0) || b[1].ord - a[1].ord).slice(0, 12).map(([c]) => c);
    cancel.draw(rows(cats, bc, (c) => catLabel(store.names.cat[c] ?? ''), lostRate, (a) => [`Cancel rate ${pct(a.ord ? a.lost / a.ord : 0)}`, `${int(a.lost)} of ${int(a.ord)} orders`]),
      { horizontal: true, left: 140, fmt: (v) => `${v.toFixed(1)}%` });

    review.draw(rows(range(LATENESS_NAMES.length), store.byValue('lbl'), (c) => LATENESS_NAMES[c] ?? '', (a) => (a.rn ? a.rsum / a.rn : null),
      (a) => [`Avg review ${a.rn ? (a.rsum / a.rn).toFixed(2) : '–'} / 5`, `Orders ${int(a.ord)}`]), { fmt: (v) => v.toFixed(1), max: 5, rotate: 30, bottom: 56 });

    lwday.draw(rows(range(7), store.byValue('wday'), (c) => store.names.wday[c] ?? '', lateRate, lateLines), { fmt: (v) => `${v.toFixed(1)}%` });

    // Delivery days by the first item's weight.
    {
      const sum = WEIGHT_NAMES.map(() => 0), n = WEIGHT_NAMES.map(() => 0);
      store.scan([], (i) => {
        const w = cols.wt?.[i], d = cols.deliv[i];
        if (cols.first[i] !== 1 || w == null || w <= 0 || d == null) return;
        const b = bandOf(w, WEIGHT_EDGES);
        sum[b] = (sum[b] as number) + d; n[b] = (n[b] as number) + 1;
      });
      const avg = sum.map((s, i) => (n[i] ? Number((s / (n[i] as number)).toFixed(1)) : null));
      weight.setOption({
        animation: false, grid: { left: 44, right: 16, top: 12, bottom: 56 },
        tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; return tipHtml(WEIGHT_NAMES[i] ?? '', [`Avg delivery ${avg[i] ?? '–'} days`, `Delivered orders ${int(n[i] ?? 0)}`]); } },
        xAxis: { type: 'category', data: WEIGHT_NAMES, ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0, rotate: 30 } },
        yAxis: { type: 'value', ...t.axis },
        series: [{ type: 'bar', data: avg, itemStyle: { color: p.s1 } }],
      }, true);
    }

    const bm = store.byValue('month');
    back.draw(rows(full, bm, short, (a) => (a.ord ? (a.rep / a.ord) * 100 : null), (a) => [`Returning ${a.ord ? pct(a.rep / a.ord) : '–'}`, `${int(a.rep)} of ${int(a.ord)} orders`]),
      { fmt: (v) => `${v.toFixed(0)}%`, rotate: 45, bottom: 52 });

    if (same) {
      const ms = scope.size ? scope : new Set(full);
      const g = [0, 1].map(() => ({ d: 0, dn: 0, l: 0, ln: 0 }));
      store.scan([], (i) => {
        const s = cols.same?.[i];
        if (cols.first[i] !== 1 || s == null || !ms.has(store.monthIdx[i] as number)) return;
        const a = g[s] as { d: number; dn: number; l: number; ln: number };
        if (cols.deliv[i] != null) { a.d += cols.deliv[i] as number; a.dn++; }
        if (cols.late[i] != null) { a.l += cols.late[i] as number; a.ln++; }
      });
      const order = [g[1], g[0]] as { d: number; dn: number; l: number; ln: number }[];
      same.setOption({
        animation: false, grid: { left: 44, right: 48, top: 28, bottom: 28 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', ...t.tip },
        xAxis: { type: 'category', data: ['Same state', 'Cross-state'], ...t.axis, splitLine: { show: false } },
        yAxis: [{ type: 'value', ...t.axis }, { type: 'value', ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, formatter: '{value}%' } }],
        series: [
          { type: 'bar', name: 'Avg delivery days', itemStyle: { color: p.s1 }, data: order.map((a) => (a.dn ? Number((a.d / a.dn).toFixed(1)) : null)) },
          { type: 'line', name: 'Late rate', yAxisIndex: 1, itemStyle: { color: p.s2 }, lineStyle: { color: p.s2 }, data: order.map((a) => (a.ln ? Number(((a.l / a.ln) * 100).toFixed(1)) : null)) },
        ],
      }, true);
    }
  };
}
