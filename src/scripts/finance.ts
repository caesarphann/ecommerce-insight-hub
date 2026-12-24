// Finance tab (Milestone 6, DECISIONS #53): KPI tiles and six charts, all read from the cross-filter store.
import { catLabel, int, money, monthLabel, pct, tipHtml } from '../lib/format';
import { barView, css, mount, palette, stackedShare, theme, type Row } from '../lib/charts';
import { $, startPage } from '../lib/page';
import { makeTiles } from '../lib/tiles';
import { dropdowns } from '../lib/dropdowns';
import { L, LITE, type Store } from '../lib/store';
import { compared } from '../lib/compare';
import { revenueBridge, rolling, topWithOther, type Mix } from '../lib/measures';

const TOP = 10;

void startPage(['bridge', 'roll', 'state', 'aov', 'pay', 'rbar'], (store: Store) => {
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
  let stateRows: number[] = [], aovRows: number[] = [];
  stateChart.on('click', (p) => { const c = stateRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('state', c); });
  aovChart.on('click', (p) => { const c = aovRows[(p as { dataIndex: number }).dataIndex]; if (c !== undefined) store.toggle('cat', c); });

  // First-time against repeat revenue (#55). Data built before `orep` existed hides both cards.
  const orep = cols.orep;
  const repChart = orep ? mount($('c-rbar')) : null;
  $('card-rbar').hidden = !orep;
  $('card-rsplit').hidden = !orep;
  repChart?.on('click', (p) => store.toggle('month', full[(p as { dataIndex: number }).dataIndex] as number));

  // Category distribution (#55): the heat table rows and the small panels filter by category.
  for (const id of ['catheat', 'catmulti']) {
    const pickCat = (e: Event): void => {
      const el = (e.target as HTMLElement).closest('[data-cat]') as HTMLElement | null;
      if (el) store.toggle('cat', Number(el.dataset.cat));
    };
    $(id).addEventListener('click', pickCat);
    $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') pickCat(e); });
  }
  const catName = (c: number): string => catLabel(store.names.cat[c] ?? '');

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

    // 5. Payment type share (orders) by month.
    payShare(full, short, (i) => (cols.first[i] === 1 && cols.pay?.[i] != null ? [cols.pay[i] as number, 1] : null), (v) => `${int(v)} orders`, (n) => catLabel(n));

    // 6 and 7. First-time against repeat: revenue by month, and the split for the period.
    if (orep && repChart) {
      const rev = [months.map(() => 0), months.map(() => 0)], orders = [months.map(() => 0), months.map(() => 0)];
      store.scan(['month'], (i) => {
        const r = orep[i] === 1 ? 1 : 0, m = store.monthIdx[i] as number;
        rev[r]![m] = rev[r]![m]! + (cols.price[i] as number) / 100;
        if (cols.first[i] === 1) orders[r]![m] = orders[r]![m]! + 1;
      });
      const scope = store.monthScope();
      const series = (name: string, r: number, color: string) => ({ type: 'bar', name, stack: 'r', itemStyle: { color },
        data: full.map((i) => ({ value: Math.round(rev[r]![i]!), itemStyle: { opacity: !scope.size || scope.has(i) ? 1 : 0.35 } })) });
      repChart.setOption({
        animation: false, grid: { left: 60, right: 12, top: 32, bottom: 52 },
        legend: { top: 0, textStyle: { color: p.mut } },
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...t.tip, valueFormatter: (v: unknown) => money(v as number) },
        xAxis: { type: 'category', data: full.map(short), ...t.axis, splitLine: { show: false }, axisLabel: { color: p.mut, rotate: 45 } },
        yAxis: { type: 'value', ...t.axis, axisLabel: { color: p.mut, formatter: (v: number) => money(v, true) } },
        series: [series('First-time', 0, p.s1), series('Repeat', 1, p.s2)],
      }, true);

      const inView = (xs: number[]): number => curIx.reduce((s, m) => s + xs[m]!, 0);
      const r = [inView(rev[0]!), inView(rev[1]!)] as const, o = [inView(orders[0]!), inView(orders[1]!)] as const;
      const all = r[0] + r[1];
      $('e-rsplit').hidden = all > 0;
      $('rsplit').hidden = all === 0;
      const circ = 2 * Math.PI * 70, share = all ? r[1] / all : 0;
      const row = (label: string, a: string, b: string): string => `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`;
      const avg = (n: number): string => (o[n]! ? money(r[n]! / o[n]!) : '–');
      $('rsplit').innerHTML = `<svg class="donut" viewBox="0 0 180 180" role="img" aria-label="Repeat customers: ${pct(share)} of revenue">`
        + `<circle cx="90" cy="90" r="70" style="stroke:${p.s1}"/>`
        + `<circle cx="90" cy="90" r="70" style="stroke:${p.s2}" stroke-dasharray="${(share * circ).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 90 90)"/>`
        + `<text x="90" y="92" class="big">${pct(share)}</text><text x="90" y="112">repeat</text></svg>`
        + `<table class="rtbl"><thead><tr><th></th><th style="color:${p.s1}">First-time</th><th style="color:${p.s2}">Repeat</th></tr></thead><tbody>`
        + row('Revenue', money(r[0], true), money(r[1], true)) + row('Orders', int(o[0]), int(o[1])) + row('Average order', avg(0), avg(1))
        + '</tbody></table>';
    }

    // 8 and 9. Revenue distribution by category: heat table (top 10 each month) and share trends.
    {
      const byMonth = months.map(() => new Map<number, number>());
      store.scan(['month', 'cat'], (i) => {
        const m = byMonth[store.monthIdx[i] as number]!, c = cols.cat[i] as number;
        m.set(c, (m.get(c) ?? 0) + (cols.price[i] as number) / 100);
      });
      const split = full.map((i) => topWithOther(byMonth[i]!, TOP));
      const overall = (c: number): number => full.reduce((s, i) => s + (byMonth[i]!.get(c) ?? 0), 0);
      const rank = (codes: Iterable<number>): number[] => [...codes].map((c) => [c, overall(c)] as const).sort((a, b) => b[1] - a[1]).map(([c]) => c);
      const share = (c: number, n: number): number => (split[n]!.total ? (byMonth[full[n]!]!.get(c) ?? 0) / split[n]!.total : 0);
      const otherShare = (n: number): number => (split[n]!.total ? split[n]!.other / split[n]!.total : 0);
      const shown = rank(new Set(split.flatMap((s) => s.top)));
      const any = store.hasFilter('cat'), scope = store.monthScope();
      const none = shown.length === 0;
      for (const id of ['catheat', 'catmulti']) { $(id).hidden = none; $(`e-${id}`).hidden = !none; }

      const peak = Math.max(1e-9, ...split.flatMap((s, n) => s.top.map((c) => share(c, n))));
      const head = full.map((i) => `<th class="${scope.has(i) ? 'on' : ''}">${short(i)}</th>`).join('');
      const body = shown.map((c) => {
        const cells = split.map((s, n) => {
          if (!s.top.includes(c)) return '<td class="nil"></td>';
          const v = share(c, n), a = 0.12 + 0.88 * (v / peak);
          return `<td class="${a > 0.55 ? 'deep' : ''}" style="background:color-mix(in srgb,var(--acc) ${Math.round(a * 100)}%,transparent)"`
            + ` title="${catName(c)}, ${short(full[n]!)}: ${money(byMonth[full[n]!]!.get(c) ?? 0)}">${(v * 100).toFixed(1)}</td>`;
        }).join('');
        return `<tr data-cat="${c}" tabindex="0" class="${any && !store.isSelected('cat', c) ? 'dim' : ''}"><th scope="row">${catName(c)}</th>${cells}</tr>`;
      }).join('');
      const foot = split.map((s, n) => `<td>${s.total ? (otherShare(n) * 100).toFixed(1) : ''}</td>`).join('');
      $('catheat').innerHTML = `<table class="htbl"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody>`
        + `<tfoot><tr><th scope="row">Other</th>${foot}</tr></tfoot></table>`;

      const nine = rank(new Set(full.flatMap((i) => [...byMonth[i]!.keys()]))).slice(0, 9);
      const panel = (name: string, ys: number[], code: number | null): string => {
        const hi = Math.max(...ys) || 1;
        const pts = ys.map((v, n) => `${((n / Math.max(1, ys.length - 1)) * 118 + 1).toFixed(1)},${(28 - (v / hi) * 26).toFixed(1)}`).join(' ');
        const attrs = code === null ? '' : ` data-cat="${code}" tabindex="0"`;
        return `<div class="mp${code !== null && any && !store.isSelected('cat', code) ? ' dim' : ''}"${attrs}><div><span>${name}</span><b>${((ys[ys.length - 1] ?? 0) * 100).toFixed(1)}%</b></div>`
          + `<svg class="spark" viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}"/></svg></div>`;
      };
      const rest = full.map((_, n) => (split[n]!.total ? Math.max(0, 1 - nine.reduce((s, c) => s + share(c, n), 0)) : 0));
      $('catmulti').innerHTML = nine.map((c) => panel(catName(c), full.map((_, n) => share(c, n)), c)).join('') + panel('Other', rest, null);
    }
  };
});
