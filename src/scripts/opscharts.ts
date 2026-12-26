// Operations charts below the funnel (Milestone 6, DECISIONS #53). Every chart follows the cross-filters.
import { catLabel, int, money, monthLabel, pct, tipHtml } from '../lib/format';
import { barView, css, mount, palette, theme, type Row } from '../lib/charts';
import { type Acc, type Store } from '../lib/store';
import { $, focusNames } from '../lib/page';
import { DIST_NAMES, LATENESS_NAMES } from '../lib/bands';

const MIN_DELIVERED = 20;
const MIN_ORDERS = 30;
const SHIP_DAYS = 10;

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
  const lsell = mount($('c-lsell'));
  const cancel = mount($('c-cancel'));
  const review = barView($('c-review'), store, 'lbl');
  const lwday = mount($('c-lwday'));
  const back = barView($('c-back'), store, 'month');
  let sellerRows: number[] = [], catRows: number[] = [];
  lsell.on('click', (e) => { const c = sellerRows[(e as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('seller', c); });
  cancel.on('click', (e) => { const c = catRows[(e as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('cat', c); });
  lwday.on('click', (e) => store.toggle('wday', (e as { dataIndex: number }).dataIndex));

  $('card-same').hidden = !cols.same;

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
        { type: 'line', name: 'Late rate', symbol: 'circle', areaStyle: { color: p.s1, opacity: 0.1 }, lineStyle: { color: p.s1, width: 2 }, itemStyle: { color: p.s1 },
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
      const series = (name: string, data: number[], color: string) => ({ type: 'line', name, stack: 'lost', symbol: 'circle', itemStyle: { color },
        lineStyle: { color, width: 2 }, areaStyle: { color, opacity: 0.45 },
        data: data.map((v, n) => ({ value: Math.round(v), symbolSize: scope.has(last12[n] as number) ? 10 : 5 })) });
      lost.setOption({
        animation: false, grid: { left: 60, right: 16, top: 32, bottom: 52 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', ...t.tip, valueFormatter: (v: unknown) => money(v as number) },
        xAxis: { type: 'category', boundaryGap: false, data: last12.map(short), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series(cols.olate ? 'Delivered late' : 'Delivered late (first item)', late, p.s1), series('Cancelled', cancelled, p.s2)],
      }, true);
    }

    drawTarget();

    distd.draw(rows(range(DIST_NAMES.length), store.byValue('dist'), (c) => (DIST_NAMES[c] ?? '').replace(' and over', '+').replace('Under ', '<').replace(' to ', '–'), days, dayLines),
      { asLine: true, labels: true, fmt: (v) => v.toFixed(1), rotate: 30, bottom: 60 });

    // Cumulative share shipped within N days of approval (first rows carry both days).
    {
      const n = new Array<number>(SHIP_DAYS + 1).fill(0);
      let all = 0;
      store.scan([], (i) => {
        const a = cols.appr?.[i], s = cols.ship?.[i];
        if (cols.first[i] !== 1 || a == null || s == null) return;
        all++;
        for (let d = Math.max(0, s - a); d <= SHIP_DAYS; d++) n[d] = (n[d] as number) + 1;
      });
      const share = n.map((v) => (all ? Number(((v / all) * 100).toFixed(1)) : null));
      ship.setOption({
        animation: false, grid: { left: 46, right: 16, top: 12, bottom: 44 },
        tooltip: { trigger: 'axis', ...t.tip, formatter: (a: unknown) => { const i = (a as { dataIndex: number }[])[0]?.dataIndex ?? 0; return tipHtml(`Within ${i} day${i === 1 ? '' : 's'}`, [`${share[i] ?? '–'}% of shipped orders`, `${int(n[i] ?? 0)} of ${int(all)}`]); } },
        xAxis: { type: 'category', boundaryGap: false, data: n.map((_, i) => String(i)), ...t.axis, splitLine: { show: false }, name: 'Days', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: p.mut } },
        yAxis: { type: 'value', max: 100, ...t.axis, axisLabel: { color: p.mut, formatter: '{value}%' } },
        series: [{ type: 'line', data: share, symbol: 'circle', itemStyle: { color: p.s1 }, lineStyle: { color: p.s1, width: 2.5 }, areaStyle: { color: p.s1, opacity: 0.12 } }],
      }, true);
    }

    // Sellers: orders against late rate.
    const bs = store.byValue('seller');
    const sellers = [...bs].filter(([c, a]) => c !== otherSeller && (a.ln >= MIN_DELIVERED || store.isSelected('seller', c)) && a.ln > 0);
    sellerRows = sellers.map(([c]) => c);
    const allLate = [...bs.values()].reduce((s, a) => s + a.lsum, 0);
    const marked = (c: number): boolean => focusNames.has(store.names.seller[c] ?? '');
    const anyS = store.hasFilter('seller');
    lsell.setOption({
      animation: false, grid: { left: 46, right: 24, top: 20, bottom: 44 },
      tooltip: { trigger: 'item', ...t.tip, formatter: (e: unknown) => { const c = sellerRows[(e as { dataIndex: number }).dataIndex] as number, a = bs.get(c); return a ? tipHtml(store.names.seller[c] ?? '', [...lateLines(a), `Share of all late orders ${allLate ? pct(a.lsum / allLate) : '–'}`]) : ''; } },
      xAxis: { type: 'value', scale: true, ...t.axis, name: 'Delivered orders', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: p.mut } },
      yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: '{value}%' } },
      series: [{ type: 'scatter', labelLayout: { hideOverlap: true }, label: { show: true, formatter: '{b}', position: 'top', color: p.mut, fontSize: 11 },
        data: sellers.map(([c, a]) => ({ name: (store.names.seller[c] ?? '').replace('Seller ', 'S'), value: [a.ln, Number((lateRate(a) ?? 0).toFixed(1))],
          symbolSize: marked(c) ? 18 : 12, itemStyle: { color: marked(c) ? p.s2 : p.s1, opacity: marked(c) || !anyS || store.isSelected('seller', c) ? 0.8 : 0.25 },
          ...(marked(c) ? { labelLayout: { hideOverlap: false }, label: { position: 'bottom', color: p.ink, fontWeight: 'bold', formatter: `{b}: ${allLate ? Math.round((a.lsum / allLate) * 100) : 0}% of late orders` } } : {}) })) }],
    }, true);

    // Cancel rate by category, as a dot plot.
    const bc = store.byValue('cat');
    const lostRate = (a: Acc): number => (a.ord ? (a.lost / a.ord) * 100 : 0);
    const cats = [...bc].filter(([c, a]) => a.ord >= MIN_ORDERS || (store.isSelected('cat', c) && a.ord > 0))
      .sort((a, b) => lostRate(b[1]) - lostRate(a[1]) || b[1].ord - a[1].ord).slice(0, 12);
    catRows = cats.map(([c]) => c);
    const anyC = store.hasFilter('cat');
    cancel.setOption({
      animation: false, grid: { left: 140, right: 20, top: 8, bottom: 24 },
      tooltip: { trigger: 'item', ...t.tip, formatter: (e: unknown) => { const [c, a] = cats[(e as { dataIndex: number }).dataIndex]!; return tipHtml(catLabel(store.names.cat[c] ?? ''), [`Cancel rate ${pct(a.ord ? a.lost / a.ord : 0)}`, `${int(a.lost)} of ${int(a.ord)} orders`]); } },
      xAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: '{value}%' } },
      yAxis: { type: 'category', inverse: true, data: cats.map(([c]) => catLabel(store.names.cat[c] ?? '')), ...t.axis, axisTick: { show: false }, splitLine: { show: true, lineStyle: { color: p.line, type: 'dotted' } }, axisLabel: { color: p.mut, interval: 0, width: 130, overflow: 'truncate' } },
      series: [{ type: 'scatter', symbolSize: 12, data: cats.map(([c, a]) => ({ value: Number(lostRate(a).toFixed(2)), itemStyle: { color: p.s1, opacity: !anyC || store.isSelected('cat', c) ? 1 : 0.25 } })) }],
    }, true);

    review.draw(rows(range(LATENESS_NAMES.length), store.byValue('lbl'), (c) => (LATENESS_NAMES[c] ?? '').replace(' days late', ' late'), (a) => (a.rn ? a.rsum / a.rn : null),
      (a) => [`Avg review ${a.rn ? (a.rsum / a.rn).toFixed(2) : '–'} / 5`, `Orders ${int(a.ord)}`]), { asLine: true, warm: true, labels: true, fmt: (v) => v.toFixed(1), max: 5, rotate: 30, bottom: 52 });

    // Late rate by weekday, as a heat strip.
    {
      const by = store.byValue('wday');
      const rates = range(7).map((d) => { const a = by.get(d); const v = a ? lateRate(a) : null; return v === null ? null : Number(v.toFixed(1)); });
      const seen = rates.filter((v): v is number => v !== null);
      const lo = Math.min(...seen), hi = Math.max(...seen);
      const anyD = store.hasFilter('wday');
      lwday.setOption({
        animation: false, grid: { left: 4, right: 4, top: 40, bottom: 56 },
        tooltip: { trigger: 'item', ...t.tip, formatter: (e: unknown) => { const d = (e as { dataIndex: number }).dataIndex, a = by.get(d); return tipHtml(store.names.wday[d] ?? '', a ? lateLines(a) : ['No orders']); } },
        xAxis: { type: 'category', data: store.names.wday, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: p.mut } },
        yAxis: { type: 'category', data: [''], show: false },
        visualMap: { show: false, min: lo, max: hi > lo ? hi : lo + 1, inRange: { color: [css('--soft'), p.s1] } },
        series: [{ type: 'heatmap', label: { show: true, formatter: (e: { value: (number | null)[] }) => (e.value[2] == null ? '–' : `${e.value[2].toFixed(1)}%`), color: p.ink },
          data: rates.map((v, d) => ({ value: [d, 0, v ?? '-'], label: { color: v !== null && v > (lo + hi) / 2 ? p.card : p.ink }, itemStyle: { borderColor: p.card, borderWidth: 3, opacity: !anyD || store.isSelected('wday', d) ? 1 : 0.3 } })) }],
      }, true);
    }

    const bm = store.byValue('month');
    back.draw(rows(full, bm, short, (a) => (a.ord ? (a.rep / a.ord) * 100 : null), (a) => [`Returning ${a.ord ? pct(a.rep / a.ord) : '–'}`, `${int(a.rep)} of ${int(a.ord)} orders`]),
      { asLine: true, fmt: (v) => `${v.toFixed(0)}%`, rotate: 45, bottom: 52 });

    // Same state against cross-state, as figures. Older data files lack the column, so the card stays hidden.
    if (cols.same) {
      const ms = scope.size ? scope : new Set(full);
      const g = [0, 1].map(() => ({ d: 0, dn: 0, l: 0, ln: 0 }));
      store.scan([], (i) => {
        const s = cols.same?.[i];
        if (cols.first[i] !== 1 || s == null || !ms.has(store.monthIdx[i] as number)) return;
        const a = g[s] as { d: number; dn: number; l: number; ln: number };
        if (cols.deliv[i] != null) { a.d += cols.deliv[i] as number; a.dn++; }
        if (cols.late[i] != null) { a.l += cols.late[i] as number; a.ln++; }
      });
      $('c-same').innerHTML = ([['Same state', g[1]], ['Cross-state', g[0]]] as const).map(([name, a]) =>
        `<div><strong>${name}</strong><b>${a!.dn ? (a!.d / a!.dn).toFixed(1) : '–'} days</b>average delivery<b>${a!.ln ? pct(a!.l / a!.ln) : '–'}</b>delivered late</div>`).join('');
    }
  };
}
