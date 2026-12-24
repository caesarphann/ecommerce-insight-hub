// Finance tab (Milestone 6, DECISIONS #53): KPI tiles and six charts, all read from the cross-filter store.
import { catLabel, int, money, monthLabel, tipHtml } from '../lib/format';
import { barView, css, mount, palette, stackedShare, theme, type Row } from '../lib/charts';
import { startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { dropdowns } from '../lib/dropdowns';
import { L, LITE, type Store } from '../lib/store';
import { compared } from '../lib/compare';
import { revenueBridge, rolling, type Mix } from '../lib/measures';

const TOP = 10;

void startPage(['bridge', 'roll', 'state', 'aov', 'pay', 'price'], (store: Store) => {
  const { meta, cols } = store.data;
  const months = meta.months.months;
  const full = months.map((_, i) => i).filter((i) => !meta.months.partial[i]);
  const short = (i: number): string => { const ym = months[i] ?? ''; return `${monthLabel(ym).slice(0, 3)} ${ym.slice(2, 4)}`; };
  const tiles = makeTiles(store, ['revenue', 'orders', 'aov', 'freight_share']);
  const syncDropdowns = dropdowns(store);

  const bridgeChart = mount(document.getElementById('c-bridge') as HTMLElement);
  const rollView = barView(document.getElementById('c-roll') as HTMLElement, store, 'month');
  const stateChart = mount(document.getElementById('c-state') as HTMLElement);
  const aovChart = mount(document.getElementById('c-aov') as HTMLElement);
  const payShare = stackedShare(document.getElementById('c-pay') as HTMLElement, store, 'pay');
  const priceShare = stackedShare(document.getElementById('c-price') as HTMLElement, store, 'pband');
  let stateRows: number[] = [], aovRows: number[] = [];
  stateChart.on('click', (p) => { const c = stateRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('state', c); });
  aovChart.on('click', (p) => { const c = aovRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('cat', c); });

  return (empty) => {
    tiles();
    syncDropdowns();
    if (empty) return;
    const p = palette();
    const t = theme(p);
    const cmp = compared(store, store.compare);
    const ix = (yms: string[]): number[] => yms.map((m) => months.indexOf(m)).filter((i) => i >= 0);
    const curIx = [...store.monthScope()].length ? [...store.monthScope()] : full;
    const prevIx = ix(cmp.p.prev);
    const curLabel = store.allMonths ? 'all months' : cmp.p.curLabel;

    // 1. Revenue bridge (item grain, by category).
    {
      const cur = new Map<number, Mix>(), prev = new Map<number, Mix>();
      const inCur = new Set(curIx), inPrev = new Set(prevIx);
      store.scan(['month'], (i) => {
        const m = store.monthIdx[i] as number;
        for (const [set, map] of [[inCur, cur], [inPrev, prev]] as const) {
          if (!set.has(m)) continue;
          const c = cols.cat[i] as number;
          const v = map.get(c) ?? { items: 0, rev: 0 };
          v.items++; v.rev += (cols.price[i] as number) / 100;
          map.set(c, v);
        }
      });
      const b = store.allMonths ? null : revenueBridge(prev, cur);
      const note = document.getElementById('e-bridge') as HTMLElement;
      note.hidden = b !== null;
      note.textContent = `No earlier period to compare ${curLabel} with.`;
      if (!b) bridgeChart.clear();
      else {
        const good = css('--good'), crit = css('--crit');
        const steps = [b.volume, b.mix, b.price];
        let run = b.from;
        const spans = steps.map((v) => { const s = [Math.min(run, run + v), Math.abs(v), v] as const; run += v; return s; });
        const names = [cmp.p.prevLabel, 'Volume', 'Mix', 'Price', cmp.p.curLabel];
        const bars = [{ v: b.from, base: 0, c: p.mut, d: null as number | null }, ...spans.map(([base, v, d]) => ({ v, base, c: d >= 0 ? good : crit, d })), { v: b.to, base: 0, c: p.s1, d: null }];
        const text = (i: number): string => { const x = bars[i]!; return x.d === null ? money(x.v, true) : `${x.d >= 0 ? '+' : '−'}${money(Math.abs(x.d), true)}`; };
        bridgeChart.setOption({
          animation: false, grid: { left: 64, right: 16, top: 24, bottom: 28 },
          tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; return tipHtml(names[i] ?? '', [text(i)]); } },
          xAxis: { type: 'category', data: names, ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0 } },
          yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
          series: [
            { type: 'bar', stack: 'w', silent: true, itemStyle: { color: 'transparent' }, data: bars.map((x) => x.base) },
            { type: 'bar', stack: 'w', data: bars.map((x) => ({ value: x.v, itemStyle: { color: x.c } })),
              label: { show: true, position: 'top', color: p.ink, formatter: (a: { dataIndex: number }) => text(a.dataIndex) } },
          ],
        }, true);
      }
    }

    // 2. Revenue by month with the 3-month rolling average.
    {
      const by = store.byValue('month');
      const revs = full.map((i) => { const a = by.get(i); return a && a.ord ? a.rev / 100 : null; });
      const avg = rolling(revs, 3);
      const rows = full.map((i, n): Row => ({ code: i, label: short(i), value: revs[n] ?? null,
        tip: tipHtml(monthLabel(months[i] ?? ''), [`Revenue ${money(revs[n] ?? 0)}`, `3-month average ${avg[n] == null ? '–' : money(avg[n] as number)}`]) }));
      rollView.draw(rows, { fmt: (v) => money(v, true), rotate: 45, bottom: 56, left: 64,
        line: { name: '3-month average', data: avg, sameAxis: true } });
    }

    // 3. State revenue against the average.
    {
      const sl = store.slices(['state'], curIx).get('state') ?? new Map<number, Float64Array>();
      const rows = [...sl].map(([c, a]) => ({ c, rev: curIx.reduce((s, m) => s + (a[m * LITE + L.rev] ?? 0), 0) / 100 }))
        .filter((r) => r.rev > 0).sort((a, b) => b.rev - a.rev);
      const avg = rows.reduce((s, r) => s + r.rev, 0) / Math.max(1, rows.length);
      stateRows = rows.map((r) => r.c);
      const any = store.hasFilter('state');
      stateChart.setOption({
        animation: false, grid: { left: 64, right: 16, top: 12, bottom: 40 },
        tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => {
          const r = rows[(a as { dataIndex: number }).dataIndex];
          return r ? tipHtml(store.names.state[r.c] ?? '', [`Revenue ${money(r.rev)}`, `${(r.rev / avg).toFixed(1)}x the state average of ${money(avg)}`]) : '';
        } },
        xAxis: { type: 'category', data: rows.map((r) => store.names.state[r.c]), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0, rotate: 90 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [
          { type: 'bar', data: rows.map((r) => ({ value: r.rev, itemStyle: { color: p.s1, opacity: !any || store.isSelected('state', r.c) ? 1 : 0.3 } })) },
          { type: 'line', symbol: 'none', silent: true, tooltip: { show: false }, data: rows.map(() => avg), lineStyle: { color: p.s2, width: 2, type: 'dashed' } },
        ],
      }, true);
    }

    // 4. Average order value by category, current period against the comparison period.
    {
      const sl = store.slices(['cat'], [...new Set([...curIx, ...prevIx])]).get('cat') ?? new Map<number, Float64Array>();
      const sum = (a: Float64Array, f: number, ms: number[]): number => ms.reduce((s, m) => s + (a[m * LITE + f] ?? 0), 0);
      const aov = (a: Float64Array, ms: number[]): number | null => { const o = sum(a, L.ord, ms); return o ? sum(a, L.rev, ms) / 100 / o : null; };
      const rows = [...sl].map(([c, a]) => ({ c, rev: sum(a, L.rev, curIx), cur: aov(a, curIx), prev: store.allMonths ? null : aov(a, prevIx) }))
        .filter((r) => r.cur !== null).sort((a, b) => b.rev - a.rev).slice(0, TOP);
      aovRows = rows.map((r) => r.c);
      const any = store.hasFilter('cat');
      const series = (name: string, data: (number | null)[], color: string) => ({ type: 'bar', name,
        itemStyle: { color }, data: data.map((v, n) => ({ value: v === null ? null : Math.round(v), itemStyle: { opacity: !any || store.isSelected('cat', rows[n]!.c) ? 1 : 0.3 } })) });
      aovChart.setOption({
        animation: false, grid: { left: 140, right: 20, top: 28, bottom: 24 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...t.tip, valueFormatter: (v: unknown) => (typeof v === 'number' ? money(v) : '–') },
        yAxis: { type: 'category', inverse: true, data: rows.map((r) => catLabel(store.names.cat[r.c] ?? '')), ...t.axis, splitLine: { show: false } },
        xAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series(curLabel, rows.map((r) => r.cur), p.s1), ...(store.allMonths ? [] : [series(cmp.p.prevLabel, rows.map((r) => r.prev), p.line)])],
      }, true);
    }

    // 5 and 6. Payment type share (orders) and price band share (revenue) by month.
    payShare(full, short, (i) => (cols.first[i] === 1 && cols.pay?.[i] != null ? [cols.pay[i] as number, 1] : null), (v) => `${int(v)} orders`, (n) => catLabel(n));
    priceShare(full, short, (i) => [store.valueOf('pband', i), (cols.price[i] as number) / 100], (v) => money(v), (n) => n);
  };
});
