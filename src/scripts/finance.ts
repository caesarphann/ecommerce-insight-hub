// Finance tab (Milestone 6, DECISIONS #53): KPI tiles and six charts, all read from the cross-filter store.
import { catLabel, int, money, monthLabel, tipHtml } from '../lib/format';
import { barView, css, mount, palette, stackedShare, theme, type Row } from '../lib/charts';
import { makeTiles } from '../lib/tiles';
import { dropdowns } from '../lib/dropdowns';
import { L, LITE, type Store } from '../lib/store';
import { compared } from '../lib/compare';
import { revenueBridge, rolling, type Mix } from '../lib/measures';
import { pctChange } from '../lib/bands';
import { $, startPage } from '../lib/page';
import { categoryChange } from './evidence';

const TOP = 10;

void startPage(['bridge', 'roll', 'state', 'aov', 'pay', 'heat', 'mini', 'rbar', 'rcard', 'cchg'], (store: Store) => {
  const { meta, cols } = store.data;
  const months = meta.months.months;
  const full = months.map((_, i) => i).filter((i) => !meta.months.partial[i]);
  const last12 = full.slice(-12);
  const short = (i: number): string => { const ym = months[i] ?? ''; return `${monthLabel(ym).slice(0, 3)} ${ym.slice(2, 4)}`; };
  const tiles = makeTiles(store, ['revenue', 'orders', 'aov', 'freight_share']);
  const syncDropdowns = dropdowns(store);
  const catChange = categoryChange(store);

  const bridgeChart = mount(document.getElementById('c-bridge') as HTMLElement);
  const rollView = barView(document.getElementById('c-roll') as HTMLElement, store, 'month');
  const stateChart = mount(document.getElementById('c-state') as HTMLElement);
  const aovChart = mount(document.getElementById('c-aov') as HTMLElement);
  const payShare = stackedShare(document.getElementById('c-pay') as HTMLElement, store, 'pay');
  const rbar = mount($('c-rbar'));
  rbar.on('click', (e) => { const i = last12[(e as { dataIndex: number }).dataIndex]; if (i !== undefined) store.toggle('month', i); });
  for (const id of ['c-heat', 'c-mini']) {
    const pickCat = (e: Event): void => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
      if (el) store.toggle('cat', Number(el.dataset.c));
    };
    $(id).addEventListener('click', pickCat);
    $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') pickCat(e); });
  }
  let stateRows: number[] = [], aovRows: number[] = [];
  stateChart.on('click', (p) => { const c = stateRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('state', c); });
  aovChart.on('click', (p) => { const c = aovRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('cat', c); });

  return (empty) => {
    tiles();
    syncDropdowns();
    if (empty) { $('c-cchg').innerHTML = ''; return; }
    catChange();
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
          animation: false, grid: { left: 70, right: 16, top: 24, bottom: 76 },
          tooltip: { trigger: 'item', ...t.tip, formatter: (a: unknown) => { const i = (a as { dataIndex: number }).dataIndex; return tipHtml(names[i] ?? '', [text(i)]); } },
          xAxis: { type: 'category', data: names, ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0, rotate: 30 } },
          yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
          series: [
            { type: 'bar', stack: 'w', silent: true, itemStyle: { color: 'transparent' }, data: bars.map((x) => x.base) },
            { type: 'bar', stack: 'w', data: bars.map((x) => ({ value: x.v, itemStyle: { color: x.c } })),
              label: { show: true, position: 'top', color: p.ink, fontSize: 10, formatter: (a: { dataIndex: number }) => text(a.dataIndex) } },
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
      rollView.draw(rows, { fmt: (v) => money(v, true), rotate: 45, thin: true, bottom: 56, left: 64,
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
        xAxis: { type: 'category', data: rows.map((r) => store.names.state[r.c]), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, interval: 0, rotate: 90, fontSize: 9 } },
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
        xAxis: { type: 'value', ...t.axis, splitNumber: 3, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series(curLabel, rows.map((r) => r.cur), p.s1), ...(store.allMonths ? [] : [series(cmp.p.prevLabel, rows.map((r) => r.prev), p.line)])],
      }, true);
    }

    // 5. Payment type share (orders) by month.
    payShare(full, short, (i) => (cols.first[i] === 1 && cols.pay?.[i] != null ? [cols.pay[i] as number, 1] : null), (v) => `${int(v)} orders`, (n) => catLabel(n));

    // 6 and 7. Revenue by category: heat table (each month's own top 10) and one small line per big category.
    {
      const sl = store.slices(['cat'], [...new Set([...last12, ...curIx, ...prevIx])]).get('cat') ?? new Map<number, Float64Array>();
      const rows = [...sl].map(([c, a]) => ({ c, v: last12.map((m) => (a[m * LITE + L.rev] ?? 0) / 100) }))
        .map((r) => ({ ...r, sum: r.v.reduce((s, x) => s + x, 0) })).filter((r) => r.sum > 0).sort((a, b) => b.sum - a.sum);
      const total = last12.map((_, n) => rows.reduce((s, r) => s + (r.v[n] as number), 0));
      const top = last12.map((_, n) => new Set([...rows].filter((r) => (r.v[n] as number) > 0).sort((a, b) => (b.v[n] as number) - (a.v[n] as number)).slice(0, TOP).map((r) => r.c)));
      const others = last12.map((_, n) => rows.filter((r) => !top[n]!.has(r.c)).reduce((s, r) => s + (r.v[n] as number), 0));
      const name = (c: number): string => catLabel(store.names.cat[c] ?? '');
      const share = (v: number, n: number): number => ((v / (total[n] || 1)) * 100);
      const cell = (v: number, n: number): string => `<td title="${money(v)}" style="background:color-mix(in srgb,var(--acc) ${Math.round(6 + Math.min(12, share(v, n)) * 3.5)}%,transparent)">${share(v, n).toFixed(0)}%</td>`;
      $('c-heat').innerHTML = `<table class="heat"><thead><tr><th>Category</th>${last12.map((i) => `<th>${short(i).replace(' ', '<br>')}</th>`).join('')}</tr></thead><tbody>`
        + rows.filter((r) => top.some((t) => t.has(r.c))).map((r) => `<tr data-c="${r.c}"${store.isSelected('cat', r.c) ? ' class="on"' : ''}><td>${name(r.c)}</td>`
          + r.v.map((v, n) => (top[n]!.has(r.c) ? cell(v, n) : '<td class="mut">·</td>')).join('') + '</tr>').join('')
        + `<tr><td>All others</td>${others.map((v, n) => `<td title="${money(v)}">${share(v, n).toFixed(0)}%</td>`).join('')}</tr></tbody></table>`;

      const nine = rows.slice(0, 9);
      // Figure and change follow the period in view and the compare toggle, like the tiles.
      const inMonths = (cats: number[], ms: number[]): number => cats.reduce((s, c) => s + ms.reduce((t, m) => t + (sl.get(c)?.[m * LITE + L.rev] ?? 0), 0), 0) / 100;
      const panel = (label: string, ys: number[], cats: number[], c: number | null): string => {
        const now = inMonths(cats, curIx), ch = store.allMonths ? null : pctChange(now, inMonths(cats, prevIx));
        const chip = ch === null ? '' : `<em class="${ch >= 0 ? 'good' : 'bad'}">${ch >= 0 ? '↑' : '↓'} ${Math.abs(ch).toFixed(1)}%</em>`;
        const hi = Math.max(...ys) || 1;
        const pts = ys.map((v, n) => `${((n / Math.max(1, ys.length - 1)) * 118 + 1).toFixed(1)},${(28 - (v / hi) * 26).toFixed(1)}`).join(' ');
        const attrs = c === null ? '' : ` data-c="${c}" tabindex="0"`;
        return `<div class="mp${c !== null && store.hasFilter('cat') && !store.isSelected('cat', c) ? ' dim' : ''}"${attrs}><span>${label}</span><div><b>${money(now, true)}</b>${chip}</div>`
          + `<svg class="spark" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg></div>`;
      };
      const rest = last12.map((_, n) => Math.max(0, (total[n] ?? 0) - nine.reduce((s, r) => s + (r.v[n] as number), 0)));
      $('c-mini').innerHTML = nine.map((r) => panel(name(r.c), r.v, [r.c], r.c)).join('') + panel('Other', rest, [...sl.keys()].filter((c) => !nine.some((r) => r.c === c)), null);
      $('mini-hint').textContent = `The 9 biggest categories plus Other. Revenue for ${curLabel}${store.allMonths ? '' : `, with the change from ${cmp.p.prevLabel}`}. Lines: latest 12 months, each on its own scale.`;
    }

    // 8 and 9. First-time vs repeat revenue. `orep` marks every item; older data only marks an order's first item.
    {
      const flag = cols.orep ?? cols.repeat;
      const rev = [0, 1].map(() => months.map(() => 0)), ord = [0, 1].map(() => months.map(() => 0));
      store.scan(['month'], (i) => {
        const f = flag?.[i];
        if (f == null) return;
        const m = store.monthIdx[i] as number;
        (rev[f]![m] as number) += (cols.price[i] as number) / 100;
        if (cols.first[i] === 1) (ord[f]![m] as number) += 1;
      });
      const scope = store.monthScope();
      const series = (label: string, k: number, color: string) => ({ type: 'bar', name: label, stack: 'r', itemStyle: { color },
        data: last12.map((m) => ({ value: Math.round(rev[k]![m] as number), itemStyle: { opacity: !scope.size || scope.has(m) ? 1 : 0.35 } })) });
      rbar.setOption({
        animation: false, grid: { left: 60, right: 16, top: 32, bottom: 52 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...t.tip, valueFormatter: (v: unknown) => money(v as number) },
        xAxis: { type: 'category', data: last12.map(short), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series('First-time', 0, p.s1), series('Repeat', 1, p.s2)],
      }, true);

      const sum = (a: number[], ms: number[]): number => ms.reduce((s, m) => s + (a[m] ?? 0), 0);
      $('c-rcard').innerHTML = (['First-time', 'Repeat'] as const).map((label, k) => {
        const now = sum(rev[k]!, curIx), before = store.allMonths ? 0 : sum(rev[k]!, prevIx), n = sum(ord[k]!, curIx);
        const ch = pctChange(now, before);
        const chip = ch === null ? 'No earlier period' : `<span class="${ch >= 0 ? 'good' : 'bad'}">${ch >= 0 ? '↑' : '↓'} ${Math.abs(ch).toFixed(1)}%</span> vs ${cmp.p.prevLabel}`;
        const ys = last12.map((m) => rev[k]![m] as number), max = Math.max(...ys, 1);
        const pts = ys.map((y, i) => `${((i / Math.max(1, ys.length - 1)) * 100).toFixed(1)},${(38 - (y / max) * 34).toFixed(1)}`).join(' ');
        return `<div class="k${k}"><strong>${label} revenue</strong><b>${money(now, true)}</b>${chip}<br>${int(n)} orders, ${n ? money(now / n) : '–'} each`
          + `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,40 ${pts} 100,40"/><polyline points="${pts}"/></svg></div>`;
      }).join('');
      $('rcard-hint').textContent = `${curLabel}${store.allMonths ? '' : ` against ${cmp.p.prevLabel}`}. Lines: latest 12 months.${cols.orep ? '' : ' Counts the first item of each order until the data is rebuilt.'}`;
    }
  };
});
